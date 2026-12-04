import { DomainError } from '../../../shared/errors/domain-error.js'

export const RESULTS = ['pass', 'conditional'] as const
export type ReviewResult = (typeof RESULTS)[number]

export const SEVERITIES = ['high', 'medium', 'low'] as const
export type Severity = (typeof SEVERITIES)[number]

/**
 * 마지막 단계 결과(FR-018, research R6). 조건부 통과는 열린 지적사항이 있어야 하고, 열린 높음 지적사항이 있으면 통과를
 * 고를 수 없다. open은 열림·조치함 상태 지적사항이다.
 */
/** 결정에 실려 온 결과 값을 읽는다(커널은 결과를 unknown으로 나른다) */
export function parseResult(value: unknown): ReviewResult {
  if (value !== 'pass' && value !== 'conditional')
    throw new DomainError('result-invalid', '결과(통과·조건부 통과)를 골라 주세요')
  return value
}

export function checkResult(raw: unknown, open: readonly { severity: Severity }[]): ReviewResult {
  const value = parseResult(raw)
  if (value === 'conditional' && open.length === 0)
    throw new DomainError('result-invalid', '조건부 통과는 열린 지적사항이 있어야 합니다')
  if (value === 'pass' && open.some((f) => f.severity === 'high'))
    throw new DomainError(
      'result-invalid',
      '열린 높음 지적사항이 있으면 조건부 통과 또는 반려만 할 수 있습니다',
    )
  return value
}

/** 지적사항이 모두 닫히면 조건부 통과는 통과가 된다(FR-025) */
export function resultAfterFindings(current: ReviewResult | null, openCount: number): ReviewResult | null {
  return current === 'conditional' && openCount === 0 ? 'pass' : current
}
