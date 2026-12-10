import { queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

/** 공통 검토 워크플로를 쓰는 영역. 경로 접두어이자 문구 네임스페이스다 */
export type ReviewArea = 'principles' | 'baselines' | 'adrs'

export interface ReviewableVersion {
  code: string
  versionNo: number
  scope: { kind: string; codes?: string[] }
  reviewRequest: Schemas['ReviewRequestDto'] | null
  permissions: { decide: boolean; manageReview: boolean }
}

/** 리뷰·컴플라이언스 평가는 결재 흐름은 따로지만 재검토 완료는 같은 모양이다 */
export type NeedsReviewArea = 'baselines' | 'adrs' | 'reviews' | 'compliance'

type Path = { code: string; versionNo: number }
type Decide = Schemas['DecideDto']
type Deprecation = { reason: string; replacementCode?: string; reviewerIds?: string[] }

/** 세 영역의 검토 엔드포인트는 경로 접두어만 다르다: 영역을 경로에 넣어 한 번만 적는다(타입은 세 경로의 합) */
const versionPath = <S extends string>(
  area: ReviewArea,
  suffix: S,
): `/api/v1/${ReviewArea}/{code}/versions/{versionNo}${S}` =>
  `/api/v1/${area}/{code}/versions/{versionNo}${suffix}`
const documentPath = <S extends string>(area: ReviewArea, suffix: S): `/api/v1/${ReviewArea}/{code}${S}` =>
  `/api/v1/${area}/{code}${suffix}`

/** 요청·응답 모양은 세 영역이 같다(ADR은 검토 요청에 예외 사유가 더해짐) */
export const reviewApi = {
  candidates: (area: ReviewArea, path: Path) =>
    unwrap(api.GET(versionPath(area, '/reviewer-candidates'), { params: { path } })),
  request: (area: ReviewArea, path: Path, reviewerIds: string[], exceptionReason?: string) =>
    unwrap<ReviewableVersion>(
      api.POST(versionPath(area, '/review-request'), {
        params: { path },
        body: { reviewerIds, ...(area === 'adrs' && exceptionReason ? { exceptionReason } : {}) },
      }),
    ),
  addReviewers: (area: ReviewArea, path: Path, userIds: string[]) =>
    unwrap<ReviewableVersion>(
      api.POST(versionPath(area, '/review-request/reviewers'), { params: { path }, body: { userIds } }),
    ),
  removeReviewer: (area: ReviewArea, path: Path, userId: string) =>
    unwrap<ReviewableVersion>(
      api.DELETE(versionPath(area, '/review-request/reviewers/{userId}'), {
        params: { path: { ...path, userId } },
      }),
    ),
  withdraw: (area: ReviewArea, path: Path) =>
    unwrap(api.DELETE(versionPath(area, '/review-request'), { params: { path } })),
  decide: (area: ReviewArea, path: Path, body: Decide) =>
    unwrap<ReviewableVersion>(api.POST(versionPath(area, '/decisions'), { params: { path }, body })),
  revise: (area: ReviewArea, code: string) =>
    unwrap<{ versionNo: number }>(api.POST(documentPath(area, '/revisions'), { params: { path: { code } } })),
  deprecate: (area: ReviewArea, code: string, body: Deprecation) =>
    unwrap(api.POST(documentPath(area, '/deprecation-request'), { params: { path: { code } }, body })),
  /** 재검토 완료(의견 10자 이상) */
  clearNeedsReview: (area: NeedsReviewArea, path: Path, reason: string) =>
    unwrap(
      area === 'compliance'
        ? api.POST('/api/v1/compliance/assessments/{code}/review-completion', {
            params: { path: { code: path.code } },
            body: { versionNo: path.versionNo, comment: reason },
          })
        : area === 'reviews'
          ? api.POST('/api/v1/reviews/{code}/review-completion', {
              params: { path: { code: path.code } },
              body: { versionNo: path.versionNo, comment: reason },
            })
          : area === 'adrs'
            ? api.DELETE('/api/v1/adrs/{code}/versions/{versionNo}/needs-review', {
                params: { path },
                body: { reason },
              })
            : api.DELETE('/api/v1/baselines/{code}/versions/{versionNo}/needs-review', {
                params: { path },
                body: { reason },
              }),
    ),
  /** 대체 대상 검색(승인된 같은 영역 문서) */
  searchApproved: async (area: ReviewArea, q: string): Promise<{ code: string; name: string }[]> => {
    if (area === 'adrs') {
      const page = await unwrap(
        api.GET('/api/v1/adrs', { params: { query: { q, status: 'approved', limit: 8 } } }),
      )
      return page.items.map((i) => ({ code: i.code, name: i.title }))
    }
    const page =
      area === 'baselines'
        ? await unwrap(
            api.GET('/api/v1/baselines', { params: { query: { q, status: 'approved', limit: 8 } } }),
          )
        : await unwrap(
            api.GET('/api/v1/principles', { params: { query: { q, status: 'approved', limit: 8 } } }),
          )
    return page.items.map((i) => ({ code: i.code, name: i.name }))
  },
}

export const reviewQueries = {
  reviewerCandidates: (area: ReviewArea, path: Path) =>
    queryOptions({
      queryKey: ['reviewer-candidates', area, path.code, path.versionNo],
      queryFn: () => reviewApi.candidates(area, path),
    }),
  approvedReplacements: (area: ReviewArea, term: string) =>
    queryOptions({
      queryKey: ['deprecate-replacement', area, term],
      queryFn: () => reviewApi.searchApproved(area, term),
    }),
}
