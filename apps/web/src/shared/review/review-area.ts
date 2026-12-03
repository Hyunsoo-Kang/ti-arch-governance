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

/** 요청·응답 모양은 세 영역이 같다(ADR은 검토 요청에 예외 사유가 더해짐) */
export const reviewApi = {
  candidates: (area: ReviewArea, path: Path) =>
    unwrap(
      area === 'adrs'
        ? api.GET('/api/v1/adrs/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } })
        : area === 'baselines'
          ? api.GET('/api/v1/baselines/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } })
          : api.GET('/api/v1/principles/{code}/versions/{versionNo}/reviewer-candidates', {
              params: { path },
            }),
    ),
  request: (area: ReviewArea, path: Path, reviewerIds: string[], exceptionReason?: string) =>
    unwrap<ReviewableVersion>(
      area === 'adrs'
        ? api.POST('/api/v1/adrs/{code}/versions/{versionNo}/review-request', {
            params: { path },
            body: { reviewerIds, ...(exceptionReason ? { exceptionReason } : {}) },
          })
        : area === 'baselines'
          ? api.POST('/api/v1/baselines/{code}/versions/{versionNo}/review-request', {
              params: { path },
              body: { reviewerIds },
            })
          : api.POST('/api/v1/principles/{code}/versions/{versionNo}/review-request', {
              params: { path },
              body: { reviewerIds },
            }),
    ),
  addReviewers: (area: ReviewArea, path: Path, userIds: string[]) =>
    unwrap<ReviewableVersion>(
      area === 'adrs'
        ? api.POST('/api/v1/adrs/{code}/versions/{versionNo}/review-request/reviewers', {
            params: { path },
            body: { userIds },
          })
        : area === 'baselines'
          ? api.POST('/api/v1/baselines/{code}/versions/{versionNo}/review-request/reviewers', {
              params: { path },
              body: { userIds },
            })
          : api.POST('/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers', {
              params: { path },
              body: { userIds },
            }),
    ),
  removeReviewer: (area: ReviewArea, path: Path, userId: string) =>
    unwrap<ReviewableVersion>(
      area === 'adrs'
        ? api.DELETE('/api/v1/adrs/{code}/versions/{versionNo}/review-request/reviewers/{userId}', {
            params: { path: { ...path, userId } },
          })
        : area === 'baselines'
          ? api.DELETE('/api/v1/baselines/{code}/versions/{versionNo}/review-request/reviewers/{userId}', {
              params: { path: { ...path, userId } },
            })
          : api.DELETE('/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers/{userId}', {
              params: { path: { ...path, userId } },
            }),
    ),
  withdraw: (area: ReviewArea, path: Path) =>
    unwrap(
      area === 'adrs'
        ? api.DELETE('/api/v1/adrs/{code}/versions/{versionNo}/review-request', { params: { path } })
        : area === 'baselines'
          ? api.DELETE('/api/v1/baselines/{code}/versions/{versionNo}/review-request', { params: { path } })
          : api.DELETE('/api/v1/principles/{code}/versions/{versionNo}/review-request', { params: { path } }),
    ),
  decide: (area: ReviewArea, path: Path, body: Decide) =>
    unwrap<ReviewableVersion>(
      area === 'adrs'
        ? api.POST('/api/v1/adrs/{code}/versions/{versionNo}/decisions', { params: { path }, body })
        : area === 'baselines'
          ? api.POST('/api/v1/baselines/{code}/versions/{versionNo}/decisions', { params: { path }, body })
          : api.POST('/api/v1/principles/{code}/versions/{versionNo}/decisions', { params: { path }, body }),
    ),
  revise: (area: ReviewArea, code: string) =>
    unwrap<{ versionNo: number }>(
      area === 'adrs'
        ? api.POST('/api/v1/adrs/{code}/revisions', { params: { path: { code } } })
        : area === 'baselines'
          ? api.POST('/api/v1/baselines/{code}/revisions', { params: { path: { code } } })
          : api.POST('/api/v1/principles/{code}/revisions', { params: { path: { code } } }),
    ),
  deprecate: (area: ReviewArea, code: string, body: Deprecation) =>
    unwrap(
      area === 'adrs'
        ? api.POST('/api/v1/adrs/{code}/deprecation-request', { params: { path: { code } }, body })
        : area === 'baselines'
          ? api.POST('/api/v1/baselines/{code}/deprecation-request', { params: { path: { code } }, body })
          : api.POST('/api/v1/principles/{code}/deprecation-request', { params: { path: { code } }, body }),
    ),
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
    return (
      await unwrap(
        area === 'baselines'
          ? api.GET('/api/v1/baselines', { params: { query: { q, status: 'approved', limit: 8 } } })
          : api.GET('/api/v1/principles', { params: { query: { q, status: 'approved', limit: 8 } } }),
      )
    ).items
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
