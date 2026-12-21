import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  checkAliases,
  checkMerge,
  checkTechName,
  namesByWord,
  normalizeTechName,
} from '../domain/technology.js'
import {
  checkRelation,
  normalizeVersionNote,
  type RelationKind,
  remapOnMerge,
} from '../domain/technology-relation.js'

/** 병합을 해석한 최종 기술 */
export interface ResolvedTechnology {
  id: string
  name: string
  aliases: string[]
  active: boolean
  defaultCategoryId: string
}

/** 기술 관계 한 건을 한 기술 쪽에서 본 모습(나가는 관계 out, 들어오는 관계 in) */
export interface RelationView {
  id: string
  kind: RelationKind
  direction: 'out' | 'in'
  technology: { id: string; name: string }
  versionNote: string | null
}

export interface TechnologyView {
  id: string
  name: string
  aliases: string[]
  defaultCategory: {
    id: string
    code: string
    label: string
    active: boolean
    scheme: string
    parentId: string | null
  }
  active: boolean
  mergedInto: { id: string; name: string } | null
  relations: RelationView[]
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
  defaultCategory: {
    select: { id: true, code: true, label: true, active: true, scheme: true, parentId: true },
  },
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

const view = (row: Row, relations: RelationView[] = []): TechnologyView => ({
  id: row.id,
  name: row.name,
  aliases: row.aliases,
  defaultCategory: row.defaultCategory,
  active: row.active,
  mergedInto: row.mergedInto,
  relations,
})

const relationSelect = {
  id: true,
  kind: true,
  versionNote: true,
  fromId: true,
  toId: true,
  from: { select: { id: true, name: true } },
  to: { select: { id: true, name: true } },
} as const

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
    /** 051 분류로 좁히기: 대분류 id면 그 아래 소분류 전부, 소분류 id면 그것만 */
    categoryId?: string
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
      ...(input.categoryId
        ? {
            defaultCategory: {
              OR: [{ id: input.categoryId }, { parentId: input.categoryId }],
            },
          }
        : {}),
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
    const relations = await this.relationsOf(rows.map((r) => r.id))
    return {
      items: rows.map((r) => view(r, relations.get(r.id) ?? [])),
      total,
      page: input.page,
      limit: input.limit,
    }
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
      return view(row, (await this.relationsOf([id])).get(id) ?? [])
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
      const touched = await this.db.client.technologyRelation.findMany({
        where: { OR: [{ fromId }, { toId: fromId }, { fromId: intoId }, { toId: intoId }] },
        select: { id: true, fromId: true, toId: true, kind: true },
      })
      const remap = remapOnMerge(touched, fromId, intoId)
      if (remap.remove.length > 0)
        await this.db.client.technologyRelation.deleteMany({ where: { id: { in: remap.remove } } })
      for (const r of remap.update)
        await this.db.client.technologyRelation.update({
          where: { id: r.id },
          data: { fromId: r.fromId, toId: r.toId },
        })
      await this.audit.record({
        action: 'technology.merged',
        targetType: 'technology',
        targetId: fromId,
        before: { name: from.name },
        after: { intoId, intoName: into.name },
      })
      return this.get(intoId)
    })
  }

  async get(id: string): Promise<TechnologyView> {
    const row = await this.db.client.technology.findUnique({ where: { id }, select })
    if (!row) throw new DomainError('not-found', '기술 없음')
    return view(row, (await this.relationsOf([id])).get(id) ?? [])
  }

  /** 기술마다 나가는·들어오는 관계(FR-034). */
  async relationsOf(ids: readonly string[]): Promise<Map<string, RelationView[]>> {
    const unique = [...new Set(ids)]
    const result = new Map<string, RelationView[]>()
    if (unique.length === 0) return result
    const rows = await this.db.client.technologyRelation.findMany({
      where: { OR: [{ fromId: { in: unique } }, { toId: { in: unique } }] },
      select: relationSelect,
      orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
    })
    const push = (id: string, r: RelationView) => result.set(id, [...(result.get(id) ?? []), r])
    for (const r of rows) {
      if (unique.includes(r.fromId))
        push(r.fromId, {
          id: r.id,
          kind: r.kind,
          direction: 'out',
          technology: r.to,
          versionNote: r.versionNote,
        })
      if (unique.includes(r.toId))
        push(r.toId, {
          id: r.id,
          kind: r.kind,
          direction: 'in',
          technology: r.from,
          versionNote: r.versionNote,
        })
    }
    return result
  }

  /** 관계 추가 — 아키텍트·관리자(FR-034). */
  async addRelation(
    actor: Subject,
    fromId: string,
    input: { toId: string; kind: RelationKind; versionNote?: string | null | undefined },
  ): Promise<TechnologyView> {
    requireAdmin(actor, 'technology.create')
    const versionNote = normalizeVersionNote(input.versionNote)
    return this.db.transaction(async () => {
      const [from, to] = await Promise.all([
        this.db.client.technology.findUnique({ where: { id: fromId } }),
        this.db.client.technology.findUnique({ where: { id: input.toId } }),
      ])
      if (!from) throw new DomainError('not-found', '기술 없음')
      if (!to || to.mergedIntoId || !to.active || from.mergedIntoId || !from.active)
        throw new DomainError('technology-relation-invalid', '사용 중인 기술끼리만 관계를 둘 수 있습니다')
      const existing = await this.db.client.technologyRelation.findMany({
        where: { kind: input.kind },
        select: { fromId: true, toId: true, kind: true },
      })
      checkRelation({ fromId, toId: input.toId, kind: input.kind }, existing)
      const row = await this.db.client.technologyRelation.create({
        data: { fromId, toId: input.toId, kind: input.kind, versionNote, createdBy: actor.userId },
      })
      await this.audit.record({
        action: 'technology.relation_added',
        targetType: 'technology',
        targetId: fromId,
        after: { relationId: row.id, kind: input.kind, toId: input.toId, toName: to.name, versionNote },
      })
      return this.get(fromId)
    })
  }

  /** 관계 삭제 — 아키텍트·관리자. 관계의 어느 쪽 기술로도 지울 수 있다. */
  async removeRelation(actor: Subject, technologyId: string, relationId: string): Promise<void> {
    requireAdmin(actor, 'technology.create')
    await this.db.transaction(async () => {
      const row = await this.db.client.technologyRelation.findUnique({ where: { id: relationId } })
      if (!row || (row.fromId !== technologyId && row.toId !== technologyId))
        throw new DomainError('not-found', '관계 없음')
      await this.db.client.technologyRelation.delete({ where: { id: relationId } })
      await this.audit.record({
        action: 'technology.relation_removed',
        targetType: 'technology',
        targetId: row.fromId,
        before: { relationId, kind: row.kind, toId: row.toId, versionNote: row.versionNote },
      })
    })
  }

  /**
   * 이름·별칭(정규화 일치)으로 기술을 찾는다(007 에이전트 도구). 병합된 기술은 남는 기술로. 못 찾은 이름은 빠진다.
   */
  async matchNames(names: readonly string[]): Promise<Map<string, { id: string; name: string }>> {
    const keys = new Map(
      names.map((n) => [n, normalizeTechName(n.trim())] as const).filter(([, k]) => k.length > 0),
    )
    if (keys.size === 0) return new Map()
    const wanted = [...new Set(keys.values())]
    const fields = { id: true, name: true } as const
    const rows = await this.db.client.technology.findMany({
      where: { OR: [{ normalizedName: { in: wanted } }, { normalizedAliases: { hasSome: wanted } }] },
      select: { ...fields, normalizedName: true, normalizedAliases: true, mergedInto: { select: fields } },
    })
    const result = new Map<string, { id: string; name: string }>()
    for (const [name, key] of keys) {
      const row =
        rows.find((r) => r.normalizedName === key) ?? rows.find((r) => r.normalizedAliases.includes(key))
      if (row) result.set(name, row.mergedInto ?? { id: row.id, name: row.name })
    }
    return result
  }

  /** 낱말 → 이름·별칭이 그 낱말과 똑같은(정규화 기준) 기술의 이름과 별칭 전부(070 FR-008) */
  async namesOf(words: readonly string[]): Promise<Map<string, string[]>> {
    const keys = words.map(normalizeTechName).filter((k) => k.length > 0)
    if (keys.length === 0) return new Map()
    const named = { name: true, aliases: true, active: true } as const
    const rows = await this.db.client.technology.findMany({
      where: { OR: [{ normalizedName: { in: keys } }, { normalizedAliases: { hasSome: keys } }] },
      select: { ...named, normalizedName: true, normalizedAliases: true, mergedInto: { select: named } },
      orderBy: { name: 'asc' },
    })
    return namesByWord(words, rows)
  }

  /** 기술 id들을 최종(병합 해석) 기술로 바꾼다. 모르는 id는 그대로 둔다. */
  async resolve(ids: readonly string[]): Promise<Map<string, ResolvedTechnology>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const fields = { id: true, name: true, aliases: true, active: true, defaultCategoryId: true } as const
    const rows = await this.db.client.technology.findMany({
      where: { id: { in: unique } },
      select: { ...fields, mergedInto: { select: fields } },
    })
    return new Map(
      rows.map((r) => {
        const { mergedInto, ...own } = r
        return [r.id, mergedInto ?? own]
      }),
    )
  }

  private async requireCategory(id: string): Promise<void> {
    const term = await this.db.client.taxonomyTerm.findUnique({ where: { id } })
    if (!term || term.scheme !== 'tech_category' || !term.active || term.parentId === null)
      throw new DomainError('validation', '기술 카테고리 오류', {
        errors: [{ field: 'defaultCategoryId', message: '사용 중인 기술 소분류를 골라 주세요' }],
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
