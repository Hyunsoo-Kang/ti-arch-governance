export type ErrorCode =
  | 'validation'
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'origin-not-allowed'
  | 'domain-not-allowed'
  | 'already-registered'
  | 'not-registered'
  | 'user-inactive'
  | 'invalid-code'
  | 'code-expired'
  | 'code-locked'
  | 'code-unavailable'
  | 'rate-limited'
  | 'no-active-challenge'
  | 'last-admin'
  | 'role-duplicate'
  | 'term-in-use'
  | 'immutable-version'
  | 'invalid-reference'
  | 'phone-missing'
  | 'no-reviewer'
  | 'unresolved-comments'
  | 'technology-exists'
  | 'technology-relation-invalid'
  | 'reviewer-requirement'
  | 'proposal-not-owned'
  | 'baseline-exception-required'
  | 'baseline-conflict-changed'
  | 'decision-locked'
  | 'invalid-supersede'
  | 'system-exists'
  | 'incomplete'
  | 'grounds-scope'
  | 'item-overlap'
  | 'sunset-date'
  | 'override-overlap'
  | 'not-your-turn'
  | 'stage-unfilled'
  | 'stage-reviewer-invalid'
  | 'stage-reviewer-ineligible'
  | 'grounds-retired'
  | 'result-invalid'
  | 'review-exists'
  | 'not-ready'
  | 'self-check-locked'
  | 'self-check-pending'
  | 'assessment-stale'
  | 'ai-disabled'
  | 'ai-quota-exceeded'
  | 'ai-busy'
  | 'ai-unavailable'
  | 'storage-unavailable'
  | 'attachment-rejected'
  | 'scope-required'

export interface FieldError {
  field: string
  message: string
}

export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: {
      errors?: FieldError[]
      retryAfterSeconds?: number
      /** 문제 응답에 그대로 더하는 값(예: 겹치는 기존 기술, 문제 항목 번호) */
      data?: Record<string, unknown>
    } = {},
  ) {
    super(message)
    this.name = 'DomainError'
  }
}

export function invalidField(field: string, message: string, data?: Record<string, unknown>): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }], ...(data ? { data } : {}) })
}
