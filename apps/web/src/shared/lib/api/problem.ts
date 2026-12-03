export interface Problem {
  type: string
  title: string
  status: number
  detail?: string
  traceId?: string
  errors?: { field: string; message: string }[]
  [key: string]: unknown
}

const PROBLEM_CODES = [
  'validation',
  'invalid-code',
  'code-expired',
  'code-locked',
  'code-unavailable',
  'unauthenticated',
  'forbidden',
  'origin-not-allowed',
  'domain-not-allowed',
  'user-inactive',
  'not-found',
  'not-registered',
  'conflict',
  'already-registered',
  'no-active-challenge',
  'last-admin',
  'role-duplicate',
  'term-in-use',
  'immutable-version',
  'invalid-reference',
  'no-reviewer',
  'unresolved-comments',
  'technology-exists',
  'technology-relation-invalid',
  'reviewer-requirement',
  'proposal-not-owned',
  'baseline-exception-required',
  'baseline-conflict-changed',
  'decision-locked',
  'invalid-supersede',
  'system-exists',
  'incomplete',
  'grounds-scope',
  'item-overlap',
  'sunset-date',
  'override-overlap',
  'not-your-turn',
  'stage-unfilled',
  'stage-reviewer-invalid',
  'stage-reviewer-ineligible',
  'grounds-retired',
  'result-invalid',
  'review-exists',
  'not-ready',
  'self-check-locked',
  'self-check-pending',
  'assessment-stale',
  'phone-missing',
  'rate-limited',
  'ai-disabled',
  'ai-quota-exceeded',
  'ai-unavailable',
  'storage-unavailable',
  'ai-busy',
  'internal',
  'network',
] as const
type ProblemCode = (typeof PROBLEM_CODES)[number]

export class ApiError extends Error {
  constructor(
    readonly code: ProblemCode,
    readonly problem: Problem | null,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'type' in value && 'status' in value
}

function problemCode(problem: Problem): ProblemCode {
  const slug = problem.type.replace('/problems/', '')
  return (PROBLEM_CODES as readonly string[]).includes(slug) ? (slug as ProblemCode) : 'internal'
}

export function toApiError(error: unknown, response?: Response): ApiError {
  const retry = response?.headers.get('retry-after')
  const retryAfter = retry ? Number(retry) : null
  if (isProblem(error)) return new ApiError(problemCode(error), error, retryAfter)
  return new ApiError(response ? 'internal' : 'network', null, retryAfter)
}
