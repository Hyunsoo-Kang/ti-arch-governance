import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  checkGateName,
  GATE_DESCRIPTION_MAX,
  type ItemInput,
  numberItems,
  numberStages,
  type Stage,
} from '../domain/templates.js'
import { Citations } from './citations.js'
import { GATE_REPOSITORY, type GateRepository, type GateRow } from './gate.repository.js'

/**
 * 게이트·체크리스트 템플릿·결재선 틀(US7, FR-001~FR-005, research R4).
 * 게이트는 관리자, 템플릿은 관리자·아키텍트가 고친다. 템플릿 저장은 승인 없이 새 버전이고(clarify Q4) 게이트는 지우지 않는다.
 */
@Injectable()
export class GatesService {
  constructor(
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(Citations) private readonly citations: Citations,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list() {
    const gates = await this.gates.gates()
    return Promise.all(
      gates.map(async (gate) => ({
        ...gate,
        checklistVersionNo: (await this.gates.latestChecklist(gate.id))?.versionNo ?? null,
        approvalLineVersionNo: (await this.gates.latestLine(gate.id))?.versionNo ?? null,
      })),
    )
  }

  async require(id: string): Promise<GateRow> {
    const gate = await this.gates.gate(id)
    if (!gate) throw new DomainError('not-found', '게이트 없음')
    return gate
  }

  create(actor: Subject, input: { name: string; description?: string | null; skippable?: boolean }) {
    requireAdmin(actor, 'review.gate.manage')
    return this.db.transaction(async () => {
      const name = await this.uniqueName(input.name)
      const gate = await this.gates.createGate({
        name,
        description: description(input.description),
        skippable: input.skippable ?? false,
      })
      await this.record('review_gate.created', gate.id, gate)
      return gate
    })
  }

  update(
    actor: Subject,
    id: string,
    input: { name?: string; description?: string | null; skippable?: boolean; active?: boolean },
  ) {
    requireAdmin(actor, 'review.gate.manage')
    return this.db.transaction(async () => {
      const before = await this.require(id)
      const gate = await this.gates.updateGate(id, {
        ...(input.name !== undefined ? { name: await this.uniqueName(input.name, id) } : {}),
        ...(input.description !== undefined ? { description: description(input.description) } : {}),
        ...(input.skippable !== undefined ? { skippable: input.skippable } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      })
      await this.record(
        before.active && input.active === false ? 'review_gate.deactivated' : 'review_gate.updated',
        id,
        gate,
        before,
      )
      return gate
    })
  }

  reorder(actor: Subject, ids: readonly string[]) {
    requireAdmin(actor, 'review.gate.manage')
    return this.db.transaction(async () => {
      const all = await this.gates.gates()
      if (
        ids.length !== all.length ||
        new Set(ids).size !== ids.length ||
        all.some((g) => !ids.includes(g.id))
      )
        throw new DomainError('validation', '모든 게이트를 한 번씩 넣어 주세요', {
          errors: [{ field: 'gateIds', message: '모든 게이트를 한 번씩 넣어 주세요' }],
        })
      await this.gates.reorder(ids)
      await this.record('review_gate.reordered', 'all', { gateIds: ids }, { gateIds: all.map((g) => g.id) })
    })
  }

  /** 템플릿 화면용: 항목 근거 표시와 근거가 바뀐 항목 */
  async checklist(gateId: string, versionNo?: number) {
    await this.require(gateId)
    const row =
      versionNo === undefined
        ? await this.gates.latestChecklist(gateId)
        : await this.gates.checklistByNo(gateId, versionNo)
    if (!row) throw new DomainError('not-found', '체크리스트 없음')
    return {
      ...row,
      items: await Promise.all(
        row.items.map(async (item) => {
          const grounds = await this.citations.views(item.grounds)
          return { ...item, grounds, groundChanged: grounds.some((g) => g.retired) }
        }),
      ),
    }
  }

  publishChecklist(actor: Subject, gateId: string, input: readonly ItemInput[]) {
    requireAdmin(actor, 'review.template.edit')
    return this.db.transaction(async () => {
      const gate = await this.require(gateId)
      const previous = await this.gates.latestChecklist(gateId)
      const { items, nextItemNo } = numberItems(
        input,
        previous?.items.map((i) => i.no) ?? [],
        gate.nextItemNo,
      )
      const keep = previous?.items.flatMap((i) => i.grounds) ?? []
      for (const [index, item] of items.entries())
        item.grounds = await this.citations.check(`items.${index}.grounds`, item.grounds, keep)
      const row = await this.gates.publishChecklist(gateId, items, actor.userId)
      await this.gates.updateGate(gateId, { nextItemNo })
      await this.record('review_checklist.published', gateId, {
        versionNo: row.versionNo,
        items: items.length,
      })
      return row
    })
  }

  async line(gateId: string, versionNo?: number) {
    await this.require(gateId)
    const row =
      versionNo === undefined
        ? await this.gates.latestLine(gateId)
        : await this.gates.lineByNo(gateId, versionNo)
    if (!row) throw new DomainError('not-found', '결재선 틀 없음')
    return row
  }

  publishLine(actor: Subject, gateId: string, input: readonly { name: string; area: Stage['area'] }[]) {
    requireAdmin(actor, 'review.template.edit')
    return this.db.transaction(async () => {
      await this.require(gateId)
      const row = await this.gates.publishLine(gateId, numberStages(input), actor.userId)
      await this.record('review_approval_line.published', gateId, {
        versionNo: row.versionNo,
        stages: row.stages,
      })
      return row
    })
  }

  private async uniqueName(name: string, exceptId?: string): Promise<string> {
    const checked = checkGateName(name)
    if (await this.gates.nameTaken(checked, exceptId))
      throw new DomainError('conflict', '같은 이름의 게이트가 있음', {
        errors: [{ field: 'name', message: '같은 이름의 게이트가 이미 있습니다' }],
      })
    return checked
  }

  private record(action: string, targetId: string, after: unknown, before?: unknown) {
    return this.audit.record({ action, targetType: 'review_gate', targetId, before, after })
  }
}

function description(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  if (trimmed.length > GATE_DESCRIPTION_MAX)
    throw new DomainError('validation', '설명이 너무 김', {
      errors: [{ field: 'description', message: `설명은 ${GATE_DESCRIPTION_MAX}자까지입니다` }],
    })
  return trimmed || null
}
