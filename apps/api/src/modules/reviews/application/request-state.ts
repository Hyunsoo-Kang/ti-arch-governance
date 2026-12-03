import { createHash } from 'node:crypto'
import type { ReviewerState } from '../domain/review.js'
import type { StagedReviewer } from '../domain/stages.js'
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

export function activeReviewerIds(request: ReviewRequestRow): string[] {
  return request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId)
}

export function bodyHash(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body)).digest('hex')
}
