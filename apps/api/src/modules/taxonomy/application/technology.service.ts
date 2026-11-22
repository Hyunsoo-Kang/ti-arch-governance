import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { checkAliases, checkMerge, checkTechName, normalizeTechName } from '../domain/technology.js'

export interface TechnologyView {
  id: string
  name: string
  aliases: string[]
  defaultCategory: { id: string; code: string; label: string; active: boolean; scheme: string }
  active: boolean
  mergedInto: { id: string; name: string } | null
}

export interface TechnologyPage {
  items: TechnologyView[]
  total: number
  page: number
  limit: number
}

const select = {
  id: true,
  name: true,
  aliases: true,
  active: true,
  mergedIntoId: true,
  defaultCategory: { select: { id: true, code: true, label: true, active: true, scheme: true } },
  mergedInto: { select: { id: true, name: true } },
} as const

type Row = {
  id: string
  name: string
  aliases: string[]
  active: boolean
  defaultCategory: TechnologyView['defaultCategory']
  mergedInto: { id: string; name: string } | null
}

const view = (row: Row): TechnologyView => ({
  id: row.id,
  name: row.name,
  aliases: row.aliases,
  defaultCategory: row.defaultCategory,
  active: row.active,
  mergedInto: row.mergedInto,
})

/** 공유 기술 목록(B4). 기준선 항목의 대상은 여기서 고른다. */
@Injectable()
export class TechnologyService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async search(input: {
    q?: string
    includeInactive?: boolean
    page: number
    limit: number
  }): Promise<TechnologyPage> {
    const key = input.q ? normalizeTechName(input.q.trim()) : ''
    const ids = key
      ? (
          await this.db.client.$queryRaw<{ id: string }[]>`
            SELECT id FROM technology
            WHERE normalized_name LIKE ${`%${key}%`}
               OR array_to_string(normalized_aliases, ' ') LIKE ${`%${key}%`}
               OR name ILIKE ${`%${input.q?.trim() ?? ''}%`}`
        ).map((r) => r.id)
      : null
    const where = {
      ...(ids ? { id: { in: ids } } : {}),
      ...(input.includeInactive ? {} : { active: true, mergedIntoId: null }),
    }
    const [total, rows] = await Promise.all([
      this.db.client.technology.count({ where }),
      this.db.client.technology.findMany({
        where,
        select,
        orderBy: { name: 'asc' },
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ])
    return { items: rows.map(view), total, page: input.page, limit: input.limit }
  }

  async create(
    actor: Subject,
    input: { name: string; aliases?: string[] | undefined; defaultCategoryId: string },
  ): Promise<TechnologyView> {
    requireAdmin(actor, 'technology.create')
    const { name, normalized } = checkTechName(input.name)
    const aliases = checkAliases(input.aliases ?? [], normalized)
    return this.db.transaction(async () => {
      await this.requireCategory(input.defaultCategoryId)
      await this.requireUnique([normalized, ...aliases.normalized])
      const row = await this.db.client.technology.create({
        data: {
          name,
          normalizedName: normalized,
          aliases: aliases.aliases,
          normalizedAliases: aliases.normalized,
          defaultCategoryId: input.defaultCategoryId,
          createdBy: actor.userId,
        },
        select,
      })
      await this.audit.record({
        action: 'technology.created',
        targetType: 'technology',
        targetId: row.id,
        after: { name, aliases: aliases.aliases, defaultCategoryId: input.defaultCategoryId },
      })
      return view(row)
    })
  }

  async update(
    actor: Subject,
    id: string,
    input: { name?: string; aliases?: string[]; defaultCategoryId?: string; active?: boolean },
  ): Promise<TechnologyView> {
    requireAdmin(actor, 'technology.manage')
    return this.db.transaction(async () => {
      const current = await this.db.client.technology.findUnique({ where: { id } })
      if (!current) throw new DomainError('not-found', '기술 없음')
      if (current.mergedIntoId) throw new DomainError('conflict', '병합된 기술은 고칠 수 없음')
      const named = input.name !== undefined ? checkTechName(input.name) : null
      const normalized = named?.normalized ?? current.normalizedName
      const aliases = checkAliases(input.aliases ?? current.aliases, normalized)
      if (input.defaultCategoryId) await this.requireCategory(input.defaultCategoryId)
      await this.requireUnique([normalized, ...aliases.normalized], id)
      const row = await this.db.client.technology.update({
        where: { id },
        data: {
          ...(named ? { name: named.name, normalizedName: named.normalized } : {}),
          aliases: aliases.aliases,
          normalizedAliases: aliases.normalized,
          ...(input.defaultCategoryId ? { defaultCategoryId: input.defaultCategoryId } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
        select,
      })
      await this.audit.record({
        action: 'technology.updated',
        targetType: 'technology',
        targetId: id,
        before: {
          name: current.name,
          aliases: current.aliases,
          defaultCategoryId: current.defaultCategoryId,
          active: current.active,
        },
        after: {
          name: row.name,
          aliases: row.aliases,
          defaultCategoryId: row.defaultCategory.id,
          active: row.active,
        },
      })
      return view(row)
    })
  }

  /** from을 into로 병합한다. 저장된 항목 값은 그대로 두고 조회에서 남는 기술로 해석한다(B4). */
  async merge(actor: Subject, fromId: string, intoId: string): Promise<TechnologyView> {
    requireAdmin(actor, 'technology.manage')
    return this.db.transaction(async () => {
      const [from, into] = await Promise.all([
        this.db.client.technology.findUnique({ where: { id: fromId } }),
        this.db.client.technology.findUnique({ where: { id: intoId } }),
      ])
      if (!from || !into) throw new DomainError('not-found', '기술 없음')
      checkMerge(from, into)
      await this.db.client.technology.updateMany({
        where: { mergedIntoId: fromId },
        data: { mergedIntoId: intoId },
      })
      await this.db.client.technology.update({
        where: { id: fromId },
        data: { mergedIntoId: intoId, active: false },
      })
      await this.audit.record({
        action: 'technology.merged',
        targetType: 'technology',
        targetId: fromId,
        before: { name: from.name },
        after: { intoId, intoName: into.name },
      })
      return view(await this.db.client.technology.findUniqueOrThrow({ where: { id: intoId }, select }))
    })
  }

  /** 기술 id들을 최종(병합 해석) 기술로 바꾼다. 모르는 id는 그대로 둔다. */
  async resolve(
    ids: readonly string[],
  ): Promise<Map<string, { id: string; name: string; aliases: string[]; active: boolean }>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const rows = await this.db.client.technology.findMany({
      where: { id: { in: unique } },
      select: {
        id: true,
        name: true,
        aliases: true,
        active: true,
        mergedInto: { select: { id: true, name: true, aliases: true, active: true } },
      },
    })
    return new Map(
      rows.map((r) => [
        r.id,
        r.mergedInto ?? { id: r.id, name: r.name, aliases: r.aliases, active: r.active },
      ]),
    )
  }

  private async requireCategory(id: string): Promise<void> {
    const term = await this.db.client.taxonomyTerm.findUnique({ where: { id } })
    if (!term || term.scheme !== 'tech_category' || !term.active)
      throw new DomainError('validation', '기술 카테고리 오류', {
        errors: [{ field: 'defaultCategoryId', message: '사용 중인 기술 카테고리를 골라 주세요' }],
      })
  }

  private async requireUnique(keys: readonly string[], exceptId?: string): Promise<void> {
    const existing = await this.db.client.technology.findFirst({
      where: {
        ...(exceptId ? { id: { not: exceptId } } : {}),
        OR: [{ normalizedName: { in: [...keys] } }, { normalizedAliases: { hasSome: [...keys] } }],
      },
      select,
    })
    if (existing)
      throw new DomainError('technology-exists', `이미 있는 기술: ${existing.name}`, {
        data: { existing: view(existing) },
      })
  }
}
