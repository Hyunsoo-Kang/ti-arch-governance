import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { authorize, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { type ReviewListStatus } from '../domain/gate-state.js'
import type { ReviewResult } from '../domain/result.js'
import { type ProgressSource, progressInclude } from './review-progress.js'
import { ReviewViews } from './review-views.js'

export interface ReviewListFilter {
  status?: ReviewListStatus | undefined
  result?: ReviewResult | undefined
  division?: DivisionCode | undefined
  systemId?: string | undefined
  cycleId?: string | undefined
  gateId?: string | undefined
  needsReview?: boolean | undefined
  openFindings?: boolean | undefined
  q?: string | undefined
  /** 프로젝트 `{부문}/{코드}` 또는 none */
  project?: string | undefined
  page: number
  limit: number
}

/** 승인·활성 원칙·기준선·ADR. 검색어가 없고 시스템을 주면 그 시스템을 대상으로 한 ADR만 */
function groundCandidateWhere(q: string, systemIds: string[]): Prisma.ArtifactWhereInput {
  return {
    type: { in: ['PRN', 'BSL', 'ADR'] },
    lifecycle: 'active',
    approvedVersionNo: { not: null },
    ...(q
      ? {
          OR: [
            { code: { startsWith: q.toUpperCase() } },
            { approvedTitle: { contains: q, mode: 'insensitive' } },
          ],
        }
      : systemIds.length > 0
        ? {
            type: 'ADR',
            versions: {
              some: { approvedAt: { not: null }, adrSystems: { some: { systemId: { in: systemIds } } } },
            },
          }
        : {}),
  }
}

/** 리뷰 목록(FR-030·FR-031). 줄은 누구에게나 진행 모양이고, 영업은 결재 요청 이후 리뷰만 본다 */
@Injectable()
export class ReviewQueries {
  constructor(
    @Inject(ReviewViews) private readonly views: ReviewViews,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(Database) private readonly db: Database,
  ) {}

  /**
   * 근거 후보(FR-010): 볼 수 있는 승인·활성 원칙·기준선·ADR의 현재 승인 버전. 시스템을 주면 그 시스템을 대상으로 한 ADR을 앞에 둔다
   */
  async groundCandidates(actor: Subject, input: { q?: string | undefined; systemId?: string | undefined }) {
    const q = input.q?.trim() ?? ''
    const systemIds = input.systemId ? await this.store.systemFamily(input.systemId) : []
    const rows = await this.db.client.artifact.findMany({
      where: groundCandidateWhere(q, systemIds),
      select: {
        code: true,
        type: true,
        architectArea: true,
        authorId: true,
        ownerId: true,
        approvedVersionNo: true,
        approvedTitle: true,
        divisions: { select: { division: { select: { code: true } } } },
        versions: {
          where: { approvedAt: { not: null } },
          select: { versionNo: true, adrSystems: { select: { systemId: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 60,
    })
    return rows
      .filter((r) =>
        authorize(actor, 'artifact.read', {
          type: r.type,
          architectArea: r.architectArea,
          divisionCodes: r.divisions.map((d) => d.division.code as DivisionCode),
          authorId: r.authorId,
          ownerId: r.ownerId,
          participantIds: [],
          approved: true,
        }),
      )
      .map((r) => ({
        code: r.code,
        type: r.type,
        versionNo: r.approvedVersionNo ?? 1,
        title: r.approvedTitle ?? '',
        forSystem: r.versions.some(
          (v) =>
            v.versionNo === r.approvedVersionNo && v.adrSystems.some((s) => systemIds.includes(s.systemId)),
        ),
      }))
      .sort((a, b) => Number(b.forSystem) - Number(a.forSystem))
      .slice(0, 20)
  }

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
    if (filter.project === 'none') where.push({ projectId: null })
    else if (filter.project) {
      const [division, code] = filter.project.split('/')
      where.push({ project: { code: code ?? '', division: { code: division ?? '' } } })
    }
    const q = filter.q?.trim()
    if (q)
      where.push({
        OR: [
          { code: { startsWith: q.toUpperCase() } },
          { searchTitle: { contains: q, mode: 'insensitive' } },
          { review: { system: { name: { contains: q, mode: 'insensitive' } } } },
        ],
      })
    const sources: ProgressSource[] = await this.db.client.artifact.findMany({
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
    })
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
