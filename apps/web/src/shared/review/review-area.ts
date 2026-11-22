import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

/** 공통 검토 워크플로(ADR-0020)를 쓰는 영역. 경로 접두어이자 문구 네임스페이스다. */
export type ReviewArea = 'principles' | 'baselines'

/** 검토 화면이 쓰는 버전 모양(원칙·기준선 공용) */
export interface ReviewableVersion {
  code: string
  versionNo: number
  scope: { kind: string; codes?: string[] }
  reviewRequest: Schemas['ReviewRequestDto'] | null
  permissions: { decide: boolean; manageReview: boolean }
}

type Path = { code: string; versionNo: number }
type Decide = Schemas['DecideDto']
type Deprecation = { reason: string; replacementCode?: string; reviewerIds?: string[] }

/** 영역별 검토 경로. 요청·응답 모양은 두 영역이 같다(contracts/openapi.yaml). */
export const reviewApi = {
  candidates: (area: ReviewArea, path: Path) =>
    unwrap(
      area === 'baselines'
        ? api.GET('/api/v1/baselines/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } })
        : api.GET('/api/v1/principles/{code}/versions/{versionNo}/reviewer-candidates', { params: { path } }),
    ),
  request: (area: ReviewArea, path: Path, reviewerIds: string[]) =>
    unwrap<ReviewableVersion>(
      area === 'baselines'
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
      area === 'baselines'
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
      area === 'baselines'
        ? api.DELETE('/api/v1/baselines/{code}/versions/{versionNo}/review-request/reviewers/{userId}', {
            params: { path: { ...path, userId } },
          })
        : api.DELETE('/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers/{userId}', {
            params: { path: { ...path, userId } },
          }),
    ),
  withdraw: (area: ReviewArea, path: Path) =>
    unwrap(
      area === 'baselines'
        ? api.DELETE('/api/v1/baselines/{code}/versions/{versionNo}/review-request', { params: { path } })
        : api.DELETE('/api/v1/principles/{code}/versions/{versionNo}/review-request', { params: { path } }),
    ),
  decide: (area: ReviewArea, path: Path, body: Decide) =>
    unwrap<ReviewableVersion>(
      area === 'baselines'
        ? api.POST('/api/v1/baselines/{code}/versions/{versionNo}/decisions', { params: { path }, body })
        : api.POST('/api/v1/principles/{code}/versions/{versionNo}/decisions', { params: { path }, body }),
    ),
  revise: (area: ReviewArea, code: string) =>
    unwrap<{ versionNo: number }>(
      area === 'baselines'
        ? api.POST('/api/v1/baselines/{code}/revisions', { params: { path: { code } } })
        : api.POST('/api/v1/principles/{code}/revisions', { params: { path: { code } } }),
    ),
  deprecate: (area: ReviewArea, code: string, body: Deprecation) =>
    unwrap(
      area === 'baselines'
        ? api.POST('/api/v1/baselines/{code}/deprecation-request', { params: { path: { code } }, body })
        : api.POST('/api/v1/principles/{code}/deprecation-request', { params: { path: { code } }, body }),
    ),
  /** 대체 대상 검색(승인된 같은 영역 문서) */
  searchApproved: async (area: ReviewArea, q: string): Promise<{ code: string; name: string }[]> =>
    (
      await unwrap(
        area === 'baselines'
          ? api.GET('/api/v1/baselines', { params: { query: { q, status: 'approved', limit: 8 } } })
          : api.GET('/api/v1/principles', { params: { query: { q, status: 'approved', limit: 8 } } }),
      )
    ).items,
}
