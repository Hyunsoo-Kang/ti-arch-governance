import { Inject, Injectable } from '@nestjs/common'
import {
  canManageProject,
  type DivisionCode,
  hasRole,
  seesDivision,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { DivisionDirectory } from '../../users/index.js'
import { checkClientAliases, checkClientName } from '../domain/client.js'

export interface ClientView {
  id: string
  name: string
  aliases: string[]
  division: { code: string; name: string }
  active: boolean
  projectCount: number
  systemCount: number
  canManage: boolean
}

/** 다른 곳(프로젝트·시스템·산출물 범위)에서 고객사를 가리킬 때 쓰는 짧은 모양 */
export interface ClientRef {
  id: string
  name: string
  divisionCode: string
}

const select = {
  id: true,
  name: true,
  aliases: true,
  active: true,
  division: { select: { code: true, name: true } },
  _count: { select: { projects: true, systems: true } },
} as const

/** 053 고객사: 부문 아래에 두고, 프로젝트·시스템·원칙·기준선·ADR 범위가 가리킨다. 지우지 않고 사용 중지한다 */
@Injectable()
export class ClientService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
  ) {}

  /** 볼 수 있는 부문(seesDivision)의 고객사. 이름순 */
  async list(
    actor: Subject,
    input: { division?: DivisionCode | undefined; includeInactive?: boolean | undefined },
  ): Promise<ClientView[]> {
    const rows = await this.db.client.client.findMany({
      where: {
        ...(input.division ? { division: { code: input.division } } : {}),
        ...(input.includeInactive ? {} : { active: true }),
      },
      select,
      orderBy: [{ division: { sortOrder: 'asc' } }, { name: 'asc' }],
    })
    return rows
      .filter((row) => seesDivision(actor, row.division.code as DivisionCode))
      .map((row) => this.view(actor, row))
  }

  async create(
    actor: Subject,
    input: { divisionCode: DivisionCode; name: string; aliases?: string[] | undefined },
  ): Promise<ClientView> {
    if (input.divisionCode === 'COMMON') throw invalidField('divisionCode', '고객사는 사업부문 아래에 둡니다')
    this.requireManage(actor, input.divisionCode)
    const name = checkClientName(input.name)
    const aliases = checkClientAliases(input.aliases ?? [], name)
    return this.db.transaction(async () => {
      const divisionId = await this.divisions.idOf(input.divisionCode)
      if (!divisionId) throw invalidField('divisionCode', '없는 부문입니다')
      await this.requireUniqueName(divisionId, name)
      const row = await this.db.client.client.create({
        data: { divisionId, name, aliases, createdBy: actor.userId },
        select,
      })
      await this.audit.record({
        action: 'client.created',
        targetType: 'client',
        targetId: row.id,
        after: { division: input.divisionCode, name, aliases },
      })
      return this.view(actor, row)
    })
  }

  /** 이름·별칭·사용 여부. 부문은 옮기지 않는다(고객사 범위 산출물의 부문이 따라 바뀌지 않게) */
  async update(
    actor: Subject,
    id: string,
    input: { name?: string | undefined; aliases?: string[] | undefined; active?: boolean | undefined },
  ): Promise<ClientView> {
    return this.db.transaction(async () => {
      const current = await this.db.client.client.findUnique({
        where: { id },
        select: { ...select, divisionId: true },
      })
      if (!current || !seesDivision(actor, current.division.code as DivisionCode))
        throw new DomainError('not-found', '고객사 없음')
      this.requireManage(actor, current.division.code as DivisionCode)
      const name = input.name !== undefined ? checkClientName(input.name) : current.name
      const aliases = checkClientAliases(input.aliases ?? current.aliases, name)
      if (name !== current.name) await this.requireUniqueName(current.divisionId, name, id)
      const row = await this.db.client.client.update({
        where: { id },
        data: {
          name,
          aliases,
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: { increment: 1 },
        },
        select,
      })
      await this.audit.record({
        action: 'client.updated',
        targetType: 'client',
        targetId: id,
        before: { name: current.name, aliases: current.aliases, active: current.active },
        after: { name: row.name, aliases: row.aliases, active: row.active },
      })
      return this.view(actor, row)
    })
  }

  /**
   * 프로젝트·시스템이 고를 고객사 검사: 있어야 하고 같은 부문이어야 한다. 새로 고를 때는 사용 중이어야 한다
   * (이미 묶인 고객사가 사용 중지돼도 그 프로젝트·시스템을 고칠 수 있게 keep이면 사용 여부를 보지 않는다)
   */
  async requireUsable(
    clientId: string,
    divisionCode: DivisionCode,
    field: string,
    keep = false,
  ): Promise<ClientRef> {
    const row = await this.db.client.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, active: true, division: { select: { code: true } } },
    })
    if (!row) throw invalidField(field, '없는 고객사입니다')
    if (row.division.code !== divisionCode) throw invalidField(field, '고객사가 이 부문에 속하지 않습니다')
    if (!keep && !row.active) throw invalidField(field, '사용 중지된 고객사입니다')
    return { id: row.id, name: row.name, divisionCode: row.division.code }
  }

  /** 범위·화면 표시용: id → 고객사. 모르는 id는 빠진다 */
  async refs(ids: readonly string[]): Promise<Map<string, ClientRef>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const rows = await this.db.client.client.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true, division: { select: { code: true } } },
    })
    return new Map(rows.map((r) => [r.id, { id: r.id, name: r.name, divisionCode: r.division.code }]))
  }

  private requireManage(actor: Subject, division: DivisionCode): void {
    if (!canManageProject(actor, division) && !hasRole(actor, 'admin'))
      throw new DomainError('forbidden', '이 부문의 고객사를 관리할 권한 없음')
  }

  private async requireUniqueName(divisionId: string, name: string, exceptId?: string): Promise<void> {
    const existing = await this.db.client.client.findFirst({
      where: {
        divisionId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    })
    if (existing) throw new DomainError('conflict', `이 부문에 같은 이름의 고객사가 있습니다: ${name}`)
  }

  private view(
    actor: Subject,
    row: {
      id: string
      name: string
      aliases: string[]
      active: boolean
      division: { code: string; name: string }
      _count: { projects: number; systems: number }
    },
  ): ClientView {
    return {
      id: row.id,
      name: row.name,
      aliases: row.aliases,
      division: row.division,
      active: row.active,
      projectCount: row._count.projects,
      systemCount: row._count.systems,
      canManage: canManageProject(actor, row.division.code as DivisionCode),
    }
  }
}
