import type { ReviewRequestRow } from '../../reviews/index.js'

/** 지정 결재자(모든 단계): 결재 중 요청과 승인된 요청의 단계 결재자 */
export function stageApproverIds(requests: readonly ReviewRequestRow[]): Set<string> {
  return new Set(
    requests
      .filter((r) => r.kind === 'approve' && (r.status === 'open' || r.status === 'approved'))
      .flatMap((r) => r.reviewers.filter((v) => v.stage !== null && !v.removedAt).map((v) => v.userId)),
  )
}
