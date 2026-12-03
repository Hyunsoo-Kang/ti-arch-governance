export const PORTFOLIO_SORTS = ['health', 'activity', 'name', 'ends'] as const
export type PortfolioSort = (typeof PORTFOLIO_SORTS)[number]

export const ACTIVITY_KINDS = [
  'adr_created',
  'adr_approved',
  'review_created',
  'review_result',
  'assessment_approved',
  'action_created',
  'ai_request',
] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export const DECISION_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'superseded',
  'deprecated',
] as const
export type DecisionStatus = (typeof DECISION_STATUSES)[number]

export const TECH_LEVELS = ['standard', 'allowed', 'assess', 'sunset', 'prohibited'] as const
type TechLevel = (typeof TECH_LEVELS)[number]

const TECH_LEVEL_RANK: Readonly<Record<TechLevel, number>> = {
  prohibited: 0,
  sunset: 1,
  assess: 2,
  allowed: 3,
  standard: 4,
}
const UNKNOWN_TECH_RANK = 5

const isTechLevel = (level: string): level is TechLevel => Object.hasOwn(TECH_LEVEL_RANK, level)

/** 위험한 수준이 먼저(금지 → 표준), 기준 없음은 마지막 */
export function techRank(level: string | null): number {
  return level !== null && isTechLevel(level) ? TECH_LEVEL_RANK[level] : UNKNOWN_TECH_RANK
}
