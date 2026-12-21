import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import {
  type ArchitectArea,
  type ArtifactType,
  type DivisionCode,
  type ReadScope,
  readScope,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { VersionStatus } from '../domain/version-status.js'
import { ArtifactSummaries, summarizeArtifact } from './artifact-summary.js'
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
  /** 그 고객사 범위 산출물만(053) */
  clientId?: string | undefined
  status?: VersionStatus | undefined
  needsReview?: boolean | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
  /** `{부문}/{코드}` 또는 `none`(프로젝트 없음) */
  project?: string | undefined
  cursor?: string | undefined
  limit: number
}

type Where = Prisma.ArtifactWhereInput
type VisibleScope = Exclude<ReadScope, { kind: 'none' }>

function projectCondition(project: string): Where {
  if (project === 'none') return { projectId: null }
  const [division, code] = project.split('/')
  return { project: { code: code ?? '', division: { code: division ?? '' } } }
}

export function filterConditions(filter: Omit<ArtifactListFilter, 'limit'>): Where[] {
  const where: Where[] = []
  if (filter.type) where.push({ type: filter.type })
  if (filter.architectArea) where.push({ architectArea: filter.architectArea })
  if (filter.includeDeprecated === false) where.push({ lifecycle: 'active' })
  if (filter.divisionCode) where.push({ divisions: { some: { division: { code: filter.divisionCode } } } })
  if (filter.divisionAnyOf)
    where.push({ divisions: { some: { division: { code: { in: filter.divisionAnyOf } } } } })
  if (filter.clientId) where.push({ clients: { some: { clientId: filter.clientId } } })
  if (filter.status) where.push({ versions: { some: { status: filter.status } } })
  if (filter.needsReview) where.push({ versions: { some: { needsReviewSince: { not: null } } } })
  for (const termId of filter.termIds ?? []) where.push({ terms: { some: { termId } } })
  for (const name of filter.tags ?? []) where.push({ tags: { some: { tag: { name } } } })
  if (filter.project) where.push(projectCondition(filter.project))
  return where
}

export function draftVisibility(scope: VisibleScope): Where[] {
  if (scope.kind !== 'scoped') return []
  return [
    { authorId: scope.userId },
    { ownerId: scope.userId },
    { divisions: { some: { division: { code: { in: scope.unapprovedIn } } } } },
    { versions: { some: { participants: { some: { userId: scope.userId } } } } },
  ]
}

export function scopeConditions(scope: VisibleScope, draftVisible: Where[]): Where[] {
  if (scope.kind !== 'scoped') return []
  return [
    {
      OR: [
        {
          divisions: { some: { division: { code: { in: scope.approvedIn } } } },
          approvedVersionNo: { not: null },
        },
        ...draftVisible,
      ],
    },
  ]
}

function textConditions(raw: string | undefined, scope: VisibleScope, draftVisible: Where[]): Where[] {
  const q = raw?.trim()
  if (!q) return []
  const draftText: Where = { searchText: { contains: q, mode: 'insensitive' } }
  return [
    {
      OR: [
        { code: { startsWith: q.toUpperCase() } },
        { approvedVersionNo: { not: null }, approvedText: { contains: q, mode: 'insensitive' } },
        scope.kind === 'all' ? draftText : { AND: [draftText, { OR: draftVisible }] },
      ],
    },
  ]
}

const matchesShown = (filter: ArtifactListFilter, view: ArtifactSummaryView) =>
  (!filter.status || view.status === filter.status) && (!filter.needsReview || view.needsReview)

@Injectable()
export class ListArtifactsQuery {
  constructor(@Inject(ArtifactSummaries) private readonly summaries: ArtifactSummaries) {}

  async execute(
    actor: Subject,
    filter: ArtifactListFilter,
  ): Promise<{ items: ArtifactSummaryView[]; nextCursor: string | null }> {
    if (filter.cursor && !UUID.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const scope = readScope(actor)
    if (scope.kind === 'none') return { items: [], nextCursor: null }
    const draftVisible = draftVisibility(scope)
    const where = [
      ...filterConditions(filter),
      ...scopeConditions(scope, draftVisible),
      ...textConditions(filter.q, scope, draftVisible),
    ]
    return this.page(actor, filter, where)
  }

  /** 열람 규칙은 행마다 다시 적용하므로 한 쪽을 채울 때까지 여러 번 읽는다 */
  private async page(
    actor: Subject,
    filter: ArtifactListFilter,
    where: Where[],
  ): Promise<{ items: ArtifactSummaryView[]; nextCursor: string | null }> {
    const items: ArtifactSummaryView[] = []
    let cursor = filter.cursor
    let exhausted = false
    for (let round = 0; round < MAX_ROUNDS && items.length < filter.limit && !exhausted; round++) {
      const rows = await this.summaries.findWhere(
        { AND: [...where, ...(cursor ? [{ id: { lt: cursor } }] : [])] },
        { orderBy: { id: 'desc' }, take: filter.limit * 2 },
      )
      exhausted = rows.length < filter.limit * 2
      for (const row of rows) {
        cursor = row.id
        const view = summarizeArtifact(actor, row)
        if (!view || !matchesShown(filter, view)) continue
        items.push(view)
        if (items.length === filter.limit) break
      }
    }
    return { items, nextCursor: items.length === filter.limit ? (cursor ?? null) : null }
  }
}
