import { REASON_MIN } from '@tig/rules'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

export interface ReviewerState {
  userId: string
  decision: 'pending' | 'approved' | 'rejected'
  removed: boolean
}

export type Outcome = 'pending' | 'approved' | 'rejected'

export function outcomeOf(reviewers: readonly ReviewerState[]): Outcome {
  const active = reviewers.filter((r) => !r.removed)
  if (active.some((r) => r.decision === 'rejected')) return 'rejected'
  if (active.length > 0 && active.every((r) => r.decision === 'approved')) return 'approved'
  return 'pending'
}

export function checkRemovable(reviewer: ReviewerState): void {
  if (reviewer.decision === 'approved') throw new DomainError('conflict', '이미 승인한 검토자는 뺄 수 없음')
}

export function missingCoverage(
  scope: readonly DivisionCode[],
  reviewers: readonly ReviewerState[],
  divisionsOf: ReadonlyMap<string, readonly DivisionCode[]>,
): DivisionCode[] {
  const covered = new Set(reviewers.filter((r) => !r.removed).flatMap((r) => divisionsOf.get(r.userId) ?? []))
  return scope.filter((d) => !covered.has(d))
}

export function checkReason(reason: string): string {
  const trimmed = reason.trim()
  if (trimmed.length < REASON_MIN)
    throw new DomainError('validation', '사유가 너무 짧음', {
      errors: [{ field: 'comment', message: `사유를 ${REASON_MIN}자 이상 적어 주세요` }],
    })
  return trimmed
}

export function checkDecider(actorId: string, authorId: string, editorIds: readonly string[]): void {
  if (actorId === authorId || editorIds.includes(actorId))
    throw new DomainError('forbidden', '이 버전을 쓰거나 고친 사람은 결정할 수 없음')
}
