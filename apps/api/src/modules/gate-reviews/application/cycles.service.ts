import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { canManageCycle, seesDivision, seesProgressOnly } from './access.js'
import { type CycleRow, REVIEW_STORE, type ReviewStore, type SystemRow } from './review.store.js'

const NAME_MAX = 60
/** 결재 요청 이후(영업에게 보이는) 리뷰 버전 상태 */
export const REQUESTED_STATUSES = ['in_review', 'approved', 'rejected', 'superseded'] as const

export interface CycleInput {
  name: string
  startsOn?: string | null | undefined
  endsOn?: string | null | undefined
}

export interface CycleView extends CycleRow {
  /** 병합으로 이름이 겹치면 "이름 (원래 시스템)" */
  label: string
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

/** 달(YYYY-MM 또는 YYYY-MM-DD)을 그달 1일로 */
function month(value: string | null | undefined, field: string): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value)
  if (!match) throw invalid(field, '기간은 연-월로 적어 주세요')
  return new Date(`${match[1]}-${match[2]}-01T00:00:00.000Z`)
}

/** 리뷰 회차(FR-006a): 시스템 아래 프로젝트·고도화 단위. 삭제하지 않고 종료한다 */
@Injectable()
export class CyclesService {
  constructor(
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async requireSystem(systemId: string): Promise<SystemRow> {
    const system = await this.store.system(systemId)
    if (!system) throw new DomainError('not-found', '시스템 없음')
    return system
  }

  /** 시스템의 회차(최근 순). 볼 수 없는 부문이면 403, 영업은 결재 요청 이후 리뷰가 있는 회차만 */
  async list(actor: Subject, systemId: string): Promise<CycleView[]> {
    const system = await this.requireSystem(systemId)
    if (!seesDivision(actor, system.divisionCode))
      throw new DomainError('forbidden', '이 부문 리뷰를 볼 권한 없음')
    const family = await this.store.systemFamily(system.id)
    let cycles = await this.store.cycles(family)
    if (seesProgressOnly(actor, system.divisionCode)) {
      const visible = await this.db.client.review.findMany({
        where: {
          cycleId: { in: cycles.map((c) => c.id) },
          discardedAt: null,
          artifact: { versions: { some: { status: { in: [...REQUESTED_STATUSES] } } } },
        },
        select: { cycleId: true },
      })
      const ids = new Set(visible.map((v) => v.cycleId))
      cycles = cycles.filter((c) => ids.has(c.id))
    }
    return this.label(system, cycles)
  }

  async create(actor: Subject, system: SystemRow, input: CycleInput): Promise<CycleRow> {
    const name = await this.uniqueName(system.id, input.name)
    const startsOn = month(input.startsOn, 'newCycle.startsOn')
    const endsOn = month(input.endsOn, 'newCycle.endsOn')
    if (startsOn && endsOn && endsOn < startsOn)
      throw invalid('newCycle.endsOn', '종료 월이 시작 월보다 빠릅니다')
    const cycle = await this.store.createCycle({
      systemId: system.id,
      name,
      startsOn,
      endsOn,
      createdBy: actor.userId,
    })
    await this.audit.record({
      action: 'review_cycle.created',
      targetType: 'review_cycle',
      targetId: cycle.id,
      after: cycle,
    })
    return cycle
  }

  update(
    actor: Subject,
    cycleId: string,
    input: { name?: string; startsOn?: string | null; endsOn?: string | null; status?: 'open' | 'closed' },
  ): Promise<CycleRow> {
    return this.db.transaction(async () => {
      const before = await this.store.cycle(cycleId)
      if (!before) throw new DomainError('not-found', '회차 없음')
      const system = await this.requireSystem(before.systemId)
      if (!canManageCycle(actor, system.divisionCode))
        throw new DomainError('forbidden', '회차는 부문 아키텍트·관리자만 고칠 수 있음')
      const patch = {
        ...(input.name !== undefined
          ? { name: await this.uniqueName(before.systemId, input.name, cycleId) }
          : {}),
        ...(input.startsOn !== undefined ? { startsOn: month(input.startsOn, 'startsOn') } : {}),
        ...(input.endsOn !== undefined ? { endsOn: month(input.endsOn, 'endsOn') } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      }
      const startsOn = patch.startsOn !== undefined ? patch.startsOn : before.startsOn
      const endsOn = patch.endsOn !== undefined ? patch.endsOn : before.endsOn
      if (startsOn && endsOn && endsOn < startsOn) throw invalid('endsOn', '종료 월이 시작 월보다 빠릅니다')
      const cycle = await this.store.updateCycle(cycleId, patch)
      await this.audit.record({
        action:
          before.status === 'open' && cycle.status === 'closed'
            ? 'review_cycle.closed'
            : 'review_cycle.updated',
        targetType: 'review_cycle',
        targetId: cycleId,
        before,
        after: cycle,
      })
      return cycle
    })
  }

  /** 병합된 시스템의 회차 이름이 겹치면 원래 시스템 이름을 붙인다 */
  async label(system: SystemRow, cycles: readonly CycleRow[]): Promise<CycleView[]> {
    const counts = new Map<string, number>()
    for (const c of cycles) counts.set(c.name.toLowerCase(), (counts.get(c.name.toLowerCase()) ?? 0) + 1)
    const others = cycles.filter((c) => c.systemId !== system.id).map((c) => c.systemId)
    const names = new Map(
      (
        await this.db.client.system.findMany({
          where: { id: { in: [...new Set(others)] } },
          select: { id: true, name: true },
        })
      ).map((s) => [s.id, s.name]),
    )
    return cycles.map((c) => ({
      ...c,
      label:
        (counts.get(c.name.toLowerCase()) ?? 0) > 1 && c.systemId !== system.id
          ? `${c.name} (${names.get(c.systemId) ?? ''})`
          : c.name,
    }))
  }

  private async uniqueName(systemId: string, value: string, exceptId?: string): Promise<string> {
    const name = value.trim()
    if (name.length === 0 || name.length > NAME_MAX)
      throw invalid('name', `회차 이름은 1~${NAME_MAX}자로 적어 주세요`)
    if (await this.store.cycleNameTaken(systemId, name, exceptId))
      throw new DomainError('conflict', '같은 이름의 회차가 있음', {
        errors: [{ field: 'name', message: '이 시스템에 같은 이름의 회차가 이미 있습니다' }],
      })
    return name
  }
}
