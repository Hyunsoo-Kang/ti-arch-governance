import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { type ProgressSource, progressInclude, ReviewViews } from './review-views.js'

export interface ReviewListFilter {
  status?: 'draft' | 'in_review' | 'approved' | 'rejected' | 'discarded' | undefined
  result?: 'pass' | 'conditional' | undefined
  division?: DivisionCode | undefined
  systemId?: string | undefined
  cycleId?: string | undefined
  gateId?: string | undefined
  needsReview?: boolean | undefined
  openFindings?: boolean | undefined
  q?: string | undefined
  page: number
  limit: number
}

/** 리뷰 목록(FR-030·FR-031). 줄은 누구에게나 진행 모양이고, 영업은 결재 요청 이후 리뷰만 본다 */
@Injectable()
export class ReviewQueries {
  constructor(
    @Inject(ReviewViews) private readonly views: ReviewViews,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(Database) private readonly db: Database,
  ) {}

  async search(actor: Subject, filter: ReviewListFilter) {
    const where: Prisma.ArtifactWhereInput[] = [{ type: 'REV' }]
    const review: Prisma.ReviewWhereInput = {}
    if (filter.status === 'discarded') review.discardedAt = { not: null }
    else review.discardedAt = null
    if (filter.result) review.result = filter.result
    if (filter.cycleId) review.cycleId = filter.cycleId
    if (filter.gateId) review.gateId = filter.gateId
    if (filter.systemId) review.systemId = { in: await this.store.systemFamily(filter.systemId) }
    where.push({ review })
    if (filter.division) where.push({ divisions: { some: { division: { code: filter.division } } } })
    const q = filter.q?.trim()
    if (q)
      where.push({
        OR: [
          { code: { startsWith: q.toUpperCase() } },
          { searchTitle: { contains: q, mode: 'insensitive' } },
          { review: { system: { name: { contains: q, mode: 'insensitive' } } } },
        ],
      })
    const sources = (await this.db.client.artifact.findMany({
      where: { AND: where },
      select: {
        id: true,
        code: true,
        authorId: true,
        ownerId: true,
        approvedVersionNo: true,
        ...progressInclude,
      },
      orderBy: { updatedAt: 'desc' },
    })) as ProgressSource[]
    let items = await this.views.progress(sources.filter((s) => this.views.access(actor, s)))
    if (filter.status && filter.status !== 'discarded')
      items = items.filter((i) => i.status === filter.status)
    if (filter.needsReview) items = items.filter((i) => i.needsReview)
    if (filter.openFindings)
      items = items.filter(
        (i) => i.findingCounts.open.high + i.findingCounts.open.medium + i.findingCounts.open.low > 0,
      )
    const pageCount = Math.max(1, Math.ceil(items.length / filter.limit))
    const page = Math.min(Math.max(1, filter.page), pageCount)
    return {
      total: items.length,
      page,
      limit: filter.limit,
      items: items.slice((page - 1) * filter.limit, page * filter.limit),
    }
  }
}
