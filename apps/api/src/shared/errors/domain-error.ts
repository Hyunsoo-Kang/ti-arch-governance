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

export interface FieldError {
  field: string
  message: string
}

export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: { errors?: FieldError[]; retryAfterSeconds?: number } = {},
  ) {
    super(message)
    this.name = 'DomainError'
  }
}
