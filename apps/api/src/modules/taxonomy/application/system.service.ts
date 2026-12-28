import { Inject, Injectable } from '@nestjs/common'
import {
  authorize,
  type DivisionCode,
  hasRole,
  requireAdmin,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { DivisionDirectory } from '../../users/index.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService } from './project.service.js'
import { ClientService } from './client.service.js'
import {
  checkSystemAliases,
  checkSystemMerge,
  checkSystemName,
  normalizeSystemName,
} from '../domain/system.js'
import { namesByWord } from '../domain/technology.js'

export interface SystemView {
  id: string
  name: string
  aliases: string[]
  division: { code: string; name: string }
  client: { id: string; name: string } | null
  active: boolean
  mergedInto: { id: string; name: string } | null
}

export interface SystemPage {
  items: SystemView[]
  total: number
  page: number
  limit: number
}

const select = {
  id: true,
  name: true,
  aliases: true,
  active: true,
  division: { select: { code: true, name: true } },
  client: { select: { id: true, name: true } },
  mergedInto: { select: { id: true, name: true } },
} as const

type Row = {
  id: string
  name: string
  aliases: string[]
  active: boolean
  division: { code: string; name: string }
  client: { id: string; name: string } | null
  mergedInto: { id: string; name: string } | null
}

const view = (row: Row): SystemView => ({
  id: row.id,
  name: row.name,
  aliases: row.aliases,
  division: row.division,
  client: row.client,
  active: row.active,
  mergedInto: row.mergedInto,
})

/** 대상 시스템 공유 목록(004 FR-005, research D10). 기술 목록과 같은 정규화·병합 규칙을 쓴다. */
@Injectable()
export class SystemService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(ClientService) private readonly clients: ClientService,
  ) {}

  async search(input: {
    q?: string
    clientId?: string
    includeInactive?: boolean
    page: number
    limit: number
  }): Promise<SystemPage> {
    const raw = input.q?.trim() ?? ''
    const key = raw ? normalizeSystemName(raw) : ''
    const ids = key
      ? (
          await this.db.client.$queryRaw<{ id: string }[]>`
            SELECT id FROM system
            WHERE normalized_name LIKE ${`%${key}%`}
               OR array_to_string(normalized_aliases, ' ') LIKE ${`%${key}%`}
               OR name ILIKE ${`%${raw}%`}`
        ).map((r) => r.id)
      : null
    const where = {
      ...(ids ? { id: { in: ids } } : {}),
      ...(input.clientId ? { clientId: input.clientId } : {}),
      ...(input.includeInactive ? {} : { active: true, mergedIntoId: null }),
    }
    const [total, rows] = await Promise.all([
      this.db.client.system.count({ where }),
      this.db.client.system.findMany({
        where,
        select,
        orderBy: { name: 'asc' },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ])
    return { items: rows.map(view), total, page: input.page, limit: input.limit }
  }

  /** ADR을 만들 수 있는 사용자가 자기 권한 범위의 부문으로 등록한다. 관리자는 어느 부문이든 */
  async create(
    actor: Subject,
    input: {
      name: string
      aliases?: string[] | undefined
      divisionCode: DivisionCode
      clientId?: string | null | undefined
    },
  ): Promise<SystemView> {
    requireAdmin(actor, 'system.create')
    const allowed =
      hasRole(actor, 'admin') ||
      authorize(actor, 'artifact.write', {
        type: 'ADR',
        architectArea: null,
        divisionCodes: [input.divisionCode],
        authorId: actor.userId,
        ownerId: actor.userId,
        participantIds: [],
        approved: false,
      })
    if (!allowed) throw new DomainError('forbidden', '이 부문의 시스템을 등록할 권한 없음')
    const { name, normalized } = checkSystemName(input.name)
    const aliases = checkSystemAliases(input.aliases ?? [], normalized)
    return this.db.transaction(async () => {
      const division = await this.division(input.divisionCode)
      const client = input.clientId
        ? await this.clients.requireUsable(input.clientId, input.divisionCode, 'clientId')
        : null
      await this.requireUnique([normalized, ...aliases.normalized])
      const row = await this.db.client.system.create({
        data: {
          name,
          normalizedName: normalized,
          aliases: aliases.aliases,
          normalizedAliases: aliases.normalized,
          divisionId: division,
          clientId: client?.id ?? null,
          createdBy: actor.userId,
        },
        select,
      })
      await this.audit.record({
        action: 'system.created',
        targetType: 'system',
        targetId: row.id,
        after: {
          name,
          aliases: aliases.aliases,
          divisionCode: input.divisionCode,
          client: client?.name ?? null,
        },
      })
      return view(row)
    })
  }

  async update(
    actor: Subject,
    id: string,
    input: {
      name?: string
      aliases?: string[]
      divisionCode?: DivisionCode
      clientId?: string | null
      active?: boolean
    },
  ): Promise<SystemView> {
    requireAdmin(actor, 'system.manage')
    return this.db.transaction(async () => {
      const current = await this.db.client.system.findUnique({
        where: { id },
        select: { ...select, normalizedName: true },
      })
      if (!current) throw new DomainError('not-found', '시스템 없음')
      if (current.mergedInto) throw new DomainError('conflict', '병합된 시스템은 고칠 수 없음')
      const named = input.name !== undefined ? checkSystemName(input.name) : null
      const normalized = named?.normalized ?? current.normalizedName
      const aliases = checkSystemAliases(input.aliases ?? current.aliases, normalized)
      const divisionId = input.divisionCode ? await this.division(input.divisionCode) : undefined
      const division = (input.divisionCode ?? current.division.code) as DivisionCode
      const clientId = input.clientId !== undefined ? input.clientId : (current.client?.id ?? null)
      // 부문을 옮기면 고객사도 그 부문 것이어야 한다. 그대로 둔 고객사는 사용 중지돼 있어도 받는다
      if (clientId)
        await this.clients.requireUsable(clientId, division, 'clientId', clientId === current.client?.id)
      await this.requireUnique([normalized, ...aliases.normalized], id)
      const row = await this.db.client.system.update({
        where: { id },
        data: {
          ...(named ? { name: named.name, normalizedName: named.normalized } : {}),
          aliases: aliases.aliases,
          normalizedAliases: aliases.normalized,
          ...(divisionId ? { divisionId } : {}),
          clientId,
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
        select,
      })
      await this.audit.record({
        action: 'system.updated',
        targetType: 'system',
        targetId: id,
        before: {
          name: current.name,
          aliases: current.aliases,
          division: current.division.code,
          client: current.client?.name ?? null,
          active: current.active,
        },
        after: {
          name: row.name,
          aliases: row.aliases,
          division: row.division.code,
          client: row.client?.name ?? null,
          active: row.active,
        },
      })
      return view(row)
    })
  }

  /** from을 into로 병합한다. ADR이 가리키는 값은 그대로 두고 조회에서 남는 시스템으로 해석한다. */
  async merge(actor: Subject, fromId: string, intoId: string): Promise<SystemView> {
    requireAdmin(actor, 'system.manage')
    return this.db.transaction(async () => {
      const [from, into] = await Promise.all([
        this.db.client.system.findUnique({ where: { id: fromId } }),
        this.db.client.system.findUnique({ where: { id: intoId } }),
      ])
      if (!from || !into) throw new DomainError('not-found', '시스템 없음')
      checkSystemMerge(from, into)
      await this.db.client.system.updateMany({
        where: { mergedIntoId: fromId },
        data: { mergedIntoId: intoId },
      })
      await this.db.client.system.update({
        where: { id: fromId },
        data: { mergedIntoId: intoId, active: false },
      })
      await this.projects.moveSystem(fromId, intoId)
      const movedServers = await this.moveStack(actor, fromId, intoId)
      const movedSolutions = await this.moveSolutions(fromId, intoId)
      await this.audit.record({
        action: 'system.merged',
        targetType: 'system',
        targetId: fromId,
        before: { name: from.name },
        after: { intoId, intoName: into.name, movedServers, movedSolutions },
      })
      return view(await this.db.client.system.findUniqueOrThrow({ where: { id: intoId }, select }))
    })
  }

  /**
   * 병합된 시스템은 어디서도 보이지 않으므로 서버 구성(045)을 남는 시스템으로 옮긴다. 둘 다 구성이 있으면 어느 쪽을 남길지
   * 사람이 정해야 해서 병합을 막는다. 옮긴 서버 수를 돌려준다
   */
  private async moveStack(actor: Subject, fromId: string, intoId: string): Promise<number> {
    const [fromServers, intoServers] = await Promise.all([
      this.db.client.systemServer.count({ where: { systemId: fromId } }),
      this.db.client.systemServer.count({ where: { systemId: intoId } }),
    ])
    if (fromServers === 0) return 0
    if (intoServers > 0)
      throw new DomainError(
        'conflict',
        '두 시스템 모두 서버 구성이 있어 병합할 수 없습니다. 남길 시스템의 서버 구성을 먼저 합치고 병합할 시스템의 서버 구성을 비운 뒤 다시 병합하세요',
      )
    await this.db.client.systemServer.updateMany({ where: { systemId: fromId }, data: { systemId: intoId } })
    await this.db.client.system.update({
      where: { id: intoId },
      data: { stackVersion: { increment: 1 }, stackUpdatedAt: new Date(), stackUpdatedBy: actor.userId },
    })
    return fromServers
  }

  /**
   * 064 솔루션 제약의 사용 시스템 연결을 남는 시스템으로 옮긴다. 같은 솔루션에 이미 연결돼 있으면 하나만 남긴다.
   * 옮긴 연결 수를 돌려준다
   */
  private async moveSolutions(fromId: string, intoId: string): Promise<number> {
    const links = await this.db.client.clientSolutionSystem.findMany({
      where: { systemId: fromId },
      select: { solutionId: true },
    })
    if (links.length === 0) return 0
    const existing = new Set(
      (
        await this.db.client.clientSolutionSystem.findMany({
          where: { systemId: intoId, solutionId: { in: links.map((l) => l.solutionId) } },
          select: { solutionId: true },
        })
      ).map((l) => l.solutionId),
    )
    const duplicate = links.filter((l) => existing.has(l.solutionId)).map((l) => l.solutionId)
    if (duplicate.length > 0)
      await this.db.client.clientSolutionSystem.deleteMany({
        where: { systemId: fromId, solutionId: { in: duplicate } },
      })
    await this.db.client.clientSolutionSystem.updateMany({
      where: { systemId: fromId },
      data: { systemId: intoId },
    })
    return links.length
  }

  /** 시스템 id들을 최종(병합 해석) 시스템으로 바꾼다. 모르는 id는 빠진다. */
  async resolve(ids: readonly string[]): Promise<Map<string, { id: string; name: string; active: boolean }>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const fields = { id: true, name: true, active: true } as const
    const rows = await this.db.client.system.findMany({
      where: { id: { in: unique } },
      select: { ...fields, mergedInto: { select: fields } },
    })
    return new Map(rows.map(({ mergedInto, ...own }) => [own.id, mergedInto ?? own]))
  }

  /** 낱말 → 이름·별칭이 그 낱말과 똑같은(정규화 기준) 시스템의 이름과 별칭 전부(070 FR-008) */
  async namesOf(words: readonly string[]): Promise<Map<string, string[]>> {
    const keys = words.map(normalizeSystemName).filter((k) => k.length > 0)
    if (keys.length === 0) return new Map()
    const named = { name: true, aliases: true, active: true } as const
    const rows = await this.db.client.system.findMany({
      where: { OR: [{ normalizedName: { in: keys } }, { normalizedAliases: { hasSome: keys } }] },
      select: { ...named, normalizedName: true, normalizedAliases: true, mergedInto: { select: named } },
      orderBy: { name: 'asc' },
    })
    return namesByWord(words, rows)
  }

  private async division(code: DivisionCode): Promise<string> {
    const id = await this.divisions.idOf(code)
    if (!id)
      throw new DomainError('validation', '부문 오류', {
        errors: [{ field: 'divisionCode', message: '없는 부문입니다' }],
      })
    return id
  }

  private async requireUnique(keys: readonly string[], exceptId?: string): Promise<void> {
    const existing = await this.db.client.system.findFirst({
      where: {
        ...(exceptId ? { id: { not: exceptId } } : {}),
        OR: [{ normalizedName: { in: [...keys] } }, { normalizedAliases: { hasSome: [...keys] } }],
      },
      select,
    })
    if (existing)
      throw new DomainError('system-exists', `이미 있는 시스템: ${existing.name}`, {
        data: { existing: view(existing) },
      })
  }
}
