import { createHash } from 'node:crypto'
import type { ReviewerState } from '../domain/review.js'
import { checkTurn, isFinalStage, type StagedReviewer } from '../domain/stages.js'
import type { ReviewRequestRow } from './review.repository.js'

export function stateOf(request: ReviewRequestRow): ReviewerState[] {
  return request.reviewers.map((r) => ({
    userId: r.userId,
    decision: r.decision,
    removed: r.removedAt !== null,
  }))
}

export function isStaged(request: ReviewRequestRow): boolean {
  return request.reviewers.some((r) => r.stage !== null)
}

export function stagedStateOf(request: ReviewRequestRow): StagedReviewer[] {
  return request.reviewers.flatMap((r) =>
    r.stage === null
      ? []
      : [{ userId: r.userId, stage: r.stage, decision: r.decision, removed: r.removedAt !== null }],
  )
}

/**
 * 이 사람이 지금 결정할 차례이고 그게 마지막 단계인지. 차례가 아니면 결정과 같은 오류(forbidden·not-your-turn)로
 * 막는다 — 마지막 승인 직전 검사를 하는 쪽(CMP 기준선 재확인)이 차례 규칙을 따로 만들지 않게.
 */
export function isFinalTurn(request: ReviewRequestRow, userId: string): boolean {
  const states = stagedStateOf(request)
  if (states.length === 0) return false
  return isFinalStage(states, checkTurn(states, userId).stage)
}

/** 이 사람이 이 요청에서 아직 결정하지 않은 검토자인지(화면의 결정 권한) */
export function isPendingReviewer(request: ReviewRequestRow | null, userId: string): boolean {
  return Boolean(
    request?.reviewers.some((r) => r.userId === userId && r.decision === 'pending' && !r.removedAt),
  )
}

export function activeReviewerIds(request: ReviewRequestRow): string[] {
  return request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId)
}

export function bodyHash(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body)).digest('hex')
}
