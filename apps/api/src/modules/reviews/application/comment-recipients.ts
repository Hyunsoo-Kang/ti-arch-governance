import { activeReviewerIds } from './request-state.js'
import type { ReviewRepository } from './review.repository.js'

/** 댓글 알림 대상: 그 버전의 편집자 + 열린 검토 요청의 (빠지지 않은) 검토자. 검토 대상 산출물 모두 같은 규칙이다 */
export async function commentRecipients(reviews: ReviewRepository, versionId: string): Promise<string[]> {
  const editors = (await reviews.editors([versionId])).get(versionId) ?? []
  const request = await reviews.openRequest(versionId)
  return [...editors, ...(request ? activeReviewerIds(request) : [])]
}
