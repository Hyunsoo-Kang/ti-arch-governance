import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import {
  type ArchitectArea,
  type ArtifactType,
  type DivisionCode,
  readScope,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { VersionStatus } from '../domain/version-status.js'
import { summarizeArtifact, summaryInclude } from './artifact-summary.js'
import type { ArtifactSummaryView } from './artifact-views.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_ROUNDS = 5

export interface ArtifactListFilter {
  type?: ArtifactType | undefined
  architectArea?: ArchitectArea | undefined
  q?: string | undefined
  includeDeprecated?: boolean | undefined
  divisionCode?: DivisionCode | undefined
  divisionAnyOf?: DivisionCode[] | undefined
  status?: VersionStatus | undefined
  needsReview?: boolean | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
  /** `{부문}/{코드}` 또는 `none`(프로젝트 없음) */
  project?: string | undefined
  cursor?: string | undefined
  limit: number
}

@Injectable()
export class ListArtifactsQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(
    actor: Subject,
    filter: ArtifactListFilter,
  ): Promise<{ items: ArtifactSummaryView[]; nextCursor: string | null }> {
    if (filter.cursor && !UUID.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const scope = readScope(actor)
    if (scope.kind === 'none') return { items: [], nextCursor: null }

    const where: Prisma.ArtifactWhereInput[] = []
    if (filter.type) where.push({ type: filter.type })
    if (filter.architectArea) where.push({ architectArea: filter.architectArea })
    if (filter.includeDeprecated === false) where.push({ lifecycle: 'active' })
    if (filter.divisionCode) where.push({ divisions: { some: { division: { code: filter.divisionCode } } } })
    if (filter.divisionAnyOf)
      where.push({ divisions: { some: { division: { code: { in: filter.divisionAnyOf } } } } })
    if (filter.status) where.push({ versions: { some: { status: filter.status } } })
    if (filter.needsReview) where.push({ versions: { some: { needsReviewSince: { not: null } } } })
    for (const termId of filter.termIds ?? []) where.push({ terms: { some: { termId } } })
    for (const name of filter.tags ?? []) where.push({ tags: { some: { tag: { name } } } })
    if (filter.project === 'none') where.push({ projectId: null })
    else if (filter.project) {
      const [division, code] = filter.project.split('/')
      where.push({ project: { code: code ?? '', division: { code: division ?? '' } } })
    }
    const draftVisible: Prisma.ArtifactWhereInput[] =
      scope.kind === 'scoped'
        ? [
            { authorId: scope.userId },
            { ownerId: scope.userId },
            { divisions: { some: { division: { code: { in: scope.unapprovedIn } } } } },
            { versions: { some: { participants: { some: { userId: scope.userId } } } } },
          ]
        : []
    if (scope.kind === 'scoped') {
      where.push({
        OR: [
          {
            divisions: { some: { division: { code: { in: scope.approvedIn } } } },
            approvedVersionNo: { not: null },
          },
          ...draftVisible,
        ],
      })
    }
    const q = filter.q?.trim()
    if (q) {
      const draftText: Prisma.ArtifactWhereInput = { searchText: { contains: q, mode: 'insensitive' } }
      where.push({
        OR: [
          { code: { startsWith: q.toUpperCase() } },
          { approvedVersionNo: { not: null }, approvedText: { contains: q, mode: 'insensitive' } },
          scope.kind === 'all' ? draftText : { AND: [draftText, { OR: draftVisible }] },
        ],
      })
    }

    const items: ArtifactSummaryView[] = []
    let cursor = filter.cursor
    let exhausted = false
    for (let round = 0; round < MAX_ROUNDS && items.length < filter.limit && !exhausted; round++) {
      const rows = await this.db.client.artifact.findMany({
        where: { AND: [...where, ...(cursor ? [{ id: { lt: cursor } }] : [])] },
        include: summaryInclude,
        orderBy: { id: 'desc' },
        take: filter.limit * 2,
      })
      exhausted = rows.length < filter.limit * 2
      for (const row of rows) {
        cursor = row.id
        const view = summarizeArtifact(actor, row)
        if (!view) continue
        if (filter.status && view.status !== filter.status) continue
        if (filter.needsReview && !view.needsReview) continue
        items.push(view)
        if (items.length === filter.limit) break
      }
    }
    return { items, nextCursor: items.length === filter.limit ? (cursor ?? null) : null }
  }
}
