import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { normalizeTagNames } from '../domain/tag-name.js'
import { ensureSelectable, normalizeLabel, validateTermCode } from '../domain/taxonomy-term.js'

export type TaxonomyScheme = 'architect_area' | 'tech_category'
export const SUGGEST_LIMIT = 10

export interface TermView {
  id: string
  scheme: TaxonomyScheme
  code: string
  label: string
  active: boolean
  usage?: number
}

export interface TagView {
  id: string
  name: string
}

const termSelect = { id: true, scheme: true, code: true, label: true, active: true } as const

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
    return rows.map(({ _count, ...term }) => ({ ...term, usage: _count.artifacts }))
  }

  async create(actor: Subject, input: { code: string; label: string }): Promise<TermView> {
    requireAdmin(actor, 'taxonomy.manage')
    const code = validateTermCode(input.code)
    const label = normalizeLabel(input.label)
    return this.db.transaction(async () => {
      const last = await this.db.client.taxonomyTerm.aggregate({
        where: { scheme: 'tech_category' },
        _max: { sortOrder: true },
      })
      try {
        const term = await this.db.client.taxonomyTerm.create({
          data: { scheme: 'tech_category', code, label, sortOrder: (last._max.sortOrder ?? -1) + 1 },
          select: termSelect,
        })
        await this.audit.record({
          action: 'taxonomy.term_created',
          targetType: 'taxonomy_term',
          targetId: term.id,
          after: { code, label },
        })
        return term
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
    input: { label?: string | undefined; active?: boolean | undefined },
  ): Promise<TermView> {
    requireAdmin(actor, 'taxonomy.manage')
    return this.db.transaction(async () => {
      const before = await this.db.client.taxonomyTerm.findUnique({ where: { id }, select: termSelect })
      if (!before) throw new DomainError('not-found', '분류 없음')
      const label = input.label === undefined ? undefined : normalizeLabel(input.label)
      const after = await this.db.client.taxonomyTerm.update({
        where: { id },
        data: {
          ...(label !== undefined ? { label } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        },
        select: termSelect,
      })
      await this.audit.record({
        action: 'taxonomy.term_updated',
        targetType: 'taxonomy_term',
        targetId: id,
        before: { label: before.label, active: before.active },
        after: { label: after.label, active: after.active },
      })
      return after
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
      if (term.scheme !== 'tech_category' || term._count.artifacts > 0)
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
    return terms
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
