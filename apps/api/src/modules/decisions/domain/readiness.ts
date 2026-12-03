import type { AdrBody } from './adr-body.js'

export const ADR_PROBLEM_TYPES = [
  'incomplete',
  'invalid-supersede',
  'baseline-conflict',
  'no-grounds',
  'no-technologies',
] as const
export type AdrProblemType = (typeof ADR_PROBLEM_TYPES)[number]

export interface AdrProblem {
  type: AdrProblemType
  message: string
  /** false면 경고(검토 요청을 막지 않음) */
  blocking: boolean
}

export interface AdrReadinessInput {
  title: string
  body: AdrBody
  groundsCount: number
  /** 대체할 ADR마다 아직 승인 상태인지 */
  supersedes: readonly { code: string; approved: boolean }[]
  /** 기준선 대비 어긋남(인용) */
  conflicts: readonly string[]
}

/** 검토 요청 사전 검사(004 FR-007·FR-008). 편집 화면에도 같은 결과를 보인다. */
export function adrReadiness(input: AdrReadinessInput): AdrProblem[] {
  const problems: AdrProblem[] = []
  const { body } = input
  const missing = [
    ...(input.title.trim() ? [] : ['제목']),
    ...(body.context.trim() ? [] : ['배경']),
    ...(body.options.length >= 2 ? [] : ['검토한 대안 2개 이상']),
    ...(body.decision && body.options.some((o) => o.no === body.decision?.optionNo) ? [] : ['결정']),
  ]
  if (missing.length > 0)
    problems.push({ type: 'incomplete', message: `${missing.join('·')}을 채워 주세요`, blocking: true })

  const stale = input.supersedes.filter((s) => !s.approved).map((s) => s.code)
  if (stale.length > 0)
    problems.push({
      type: 'invalid-supersede',
      message: `대체할 ADR이 승인 상태가 아닙니다: ${stale.join(', ')}`,
      blocking: true,
    })

  if (input.conflicts.length > 0)
    problems.push({
      type: 'baseline-conflict',
      message: `기준선과 어긋나는 기술이 있습니다(${input.conflicts.join(', ')}). 검토를 요청하려면 예외 사유와 그 기준선의 아키텍트 검토자가 필요합니다`,
      blocking: false,
    })
  if (input.groundsCount === 0)
    problems.push({ type: 'no-grounds', message: '근거(원칙·기준선 항목)가 없습니다', blocking: false })
  if (body.technologyIds.length === 0)
    problems.push({ type: 'no-technologies', message: '관련 기술이 없습니다', blocking: false })
  return problems
}
