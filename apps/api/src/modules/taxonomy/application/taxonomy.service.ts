import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { normalizeTagNames } from '../domain/tag-name.js'
import { checkTemplate, readTemplate, type SpecField } from '../../../shared/spec/spec-field.js'
import { ensureSelectable, normalizeLabel, validateTermCode } from '../domain/taxonomy-term.js'

export type TaxonomyScheme = 'architect_area' | 'tech_category'
export const SUGGEST_LIMIT = 10

export interface TermView {
  id: string
  scheme: TaxonomyScheme
  code: string
  label: string
  active: boolean
  parentId: string | null
  specTemplate: SpecField[]
  usage?: number
}

export interface TagView {
  id: string
  name: string
}

const termSelect = {
  id: true,
  scheme: true,
  code: true,
  label: true,
  active: true,
  parentId: true,
  specTemplate: true,
} as const

type TermRow = {
  id: string
  scheme: TaxonomyScheme
  code: string
  label: string
  active: boolean
  parentId: string | null
  specTemplate: unknown
}

const termView = (row: TermRow): TermView => ({ ...row, specTemplate: readTemplate(row.specTemplate) })

@Injectable()
export class TaxonomyService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async list(scheme: TaxonomyScheme, includeInactive: boolean): Promise<Required<TermView>[]> {
    const rows = await this.db.client.taxonomyTerm.findMany({
      where: { scheme, ...(includeInactive ? {} : { active: true }) },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
      select: { ...termSelect, _count: { select: { artifacts: true } } },
    })
    return rows.map(({ _count, ...term }) => ({ ...termView(term), usage: _count.artifacts }))
  }

  /** 대분류는 상위 없이, 소분류는 대분류 아래에 만든다(FR-031). 스펙 틀은 소분류만(FR-032). */
  async create(
    actor: Subject,
    input: {
      code: string
      label: string
      parentId?: string | undefined
      specTemplate?: unknown[] | undefined
    },
  ): Promise<TermView> {
    requireAdmin(actor, 'taxonomy.manage')
    const code = validateTermCode(input.code)
    const label = normalizeLabel(input.label)
    const parentId = input.parentId ?? null
    if (!parentId && input.specTemplate && input.specTemplate.length > 0)
      throw new DomainError('validation', '스펙 틀 오류', {
        errors: [{ field: 'specTemplate', message: '스펙 틀은 소분류에만 둘 수 있습니다' }],
      })
    const template = input.specTemplate ? checkTemplate(input.specTemplate) : []
    return this.db.transaction(async () => {
      if (parentId) await this.requireTopCategory(parentId)
      const last = await this.db.client.taxonomyTerm.aggregate({
        where: { scheme: 'tech_category', parentId },
        _max: { sortOrder: true },
      })
      try {
        const term = await this.db.client.taxonomyTerm.create({
          data: {
            scheme: 'tech_category',
            code,
            label,
            parentId,
            ...(parentId ? { specTemplate: template } : {}),
            sortOrder: (last._max.sortOrder ?? -1) + 1,
          },
          select: termSelect,
        })
        await this.audit.record({
          action: 'taxonomy.term_created',
          targetType: 'taxonomy_term',
          targetId: term.id,
          after: { code, label, parentId, specTemplate: parentId ? template : null },
        })
        return termView(term)
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
          throw new DomainError('validation', '이미 있는 코드', {
            errors: [{ field: 'code', message: '이미 있는 코드입니다' }],
          })
        throw error
      }
    })
  }

  async update(
    actor: Subject,
    id: string,
    input: {
      label?: string | undefined
      active?: boolean | undefined
      specTemplate?: unknown[] | undefined
      sortOrder?: number | undefined
    },
  ): Promise<TermView> {
    requireAdmin(actor, 'taxonomy.manage')
    const template = input.specTemplate === undefined ? undefined : checkTemplate(input.specTemplate)
    return this.db.transaction(async () => {
      const before = await this.db.client.taxonomyTerm.findUnique({ where: { id }, select: termSelect })
      if (!before) throw new DomainError('not-found', '분류 없음')
      if (template !== undefined && (before.scheme !== 'tech_category' || before.parentId === null))
        throw new DomainError('validation', '스펙 틀 오류', {
          errors: [{ field: 'specTemplate', message: '스펙 틀은 소분류에만 둘 수 있습니다' }],
        })
      const label = input.label === undefined ? undefined : normalizeLabel(input.label)
      const after = await this.db.client.taxonomyTerm.update({
        where: { id },
        data: {
          ...(label !== undefined ? { label } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          ...(template !== undefined ? { specTemplate: template } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        select: termSelect,
      })
      await this.audit.record({
        action: 'taxonomy.term_updated',
        targetType: 'taxonomy_term',
        targetId: id,
        before: {
          label: before.label,
          active: before.active,
          ...(template !== undefined ? { specTemplate: readTemplate(before.specTemplate) } : {}),
        },
        after: {
          label: after.label,
          active: after.active,
          ...(template !== undefined ? { specTemplate: template } : {}),
        },
      })
      return termView(after)
    })
  }

  async remove(actor: Subject, id: string): Promise<void> {
    requireAdmin(actor, 'taxonomy.manage')
    await this.db.transaction(async () => {
      const term = await this.db.client.taxonomyTerm.findUnique({
        where: { id },
        select: { ...termSelect, _count: { select: { artifacts: true } } },
      })
      if (!term) throw new DomainError('not-found', '분류 없음')
      const [children, technologies, items] = await Promise.all([
        this.db.client.taxonomyTerm.count({ where: { parentId: id } }),
        this.db.client.technology.count({ where: { defaultCategoryId: id } }),
        this.db.client.baselineItem.count({ where: { categoryId: id } }),
      ])
      if (term.scheme !== 'tech_category' || term._count.artifacts + children + technologies + items > 0)
        throw new DomainError('term-in-use', '삭제할 수 없는 분류')
      await this.db.client.taxonomyTerm.delete({ where: { id } })
      await this.audit.record({
        action: 'taxonomy.term_deleted',
        targetType: 'taxonomy_term',
        targetId: id,
        before: { code: term.code, label: term.label, active: term.active },
      })
    })
  }

  async suggest(q: string): Promise<TagView[]> {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    const escaped = needle.replace(/[\\%_]/g, (c) => `\\${c}`)
    return this.db.client.$queryRaw<TagView[]>`
      SELECT id, name FROM tag
      WHERE name LIKE ${`${escaped}%`} OR name % ${needle} OR name LIKE ${`%${escaped}%`}
      ORDER BY (name LIKE ${`${escaped}%`}) DESC, similarity(name, ${needle}) DESC, name
      LIMIT ${SUGGEST_LIMIT}`
  }

  async resolveTerms(ids: readonly string[], current: readonly string[]): Promise<TermView[]> {
    const unique = [...new Set(ids)]
    const terms = await this.db.client.taxonomyTerm.findMany({
      where: { id: { in: unique } },
      select: termSelect,
    })
    ensureSelectable(terms, unique, current)
    return terms.map(termView)
  }

  private async requireTopCategory(id: string): Promise<void> {
    const parent = await this.db.client.taxonomyTerm.findUnique({ where: { id } })
    if (!parent || parent.scheme !== 'tech_category' || parent.parentId !== null)
      throw new DomainError('validation', '상위 분류 오류', {
        errors: [{ field: 'parentId', message: '대분류만 상위로 고를 수 있습니다' }],
      })
  }

  async upsertTags(names: readonly string[], actorId: string): Promise<TagView[]> {
    const normalized = normalizeTagNames(names)
    const tags: TagView[] = []
    for (const name of normalized) {
      tags.push(
        await this.db.client.tag.upsert({
          where: { name },
          update: {},
          create: { name, createdBy: actorId },
          select: { id: true, name: true },
        }),
      )
    }
    return tags
  }
}
