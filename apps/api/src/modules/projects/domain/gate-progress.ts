import { daysBetween } from './dates.js'

export const GATE_STATES = ['passed', 'in_review', 'draft', 'rejected', 'upcoming'] as const
export type GateState = (typeof GATE_STATES)[number]

/** 프로젝트 리뷰 한 건의 게이트 진행에 필요한 모양 */
export interface GateReview {
  gateId: string
  /** 보이는 최신 버전 상태 */
  status: string
  /** 승인본이 있다(통과·조건부 통과) */
  approved: boolean
}

export interface GateInput {
  id: string
  name: string
  sortOrder: number
  skippable: boolean
}

export interface GateProgress {
  id: string
  name: string
  state: GateState
  dueOn: string | null
  /** 계획 기한이 지났는데 통과하지 않았다 */
  overdue: boolean
  /** 계획 기한까지 남은 일수(통과했거나 기한이 없으면 null) */
  daysLeft: number | null
}

/**
 * 게이트별 상태(spec FR-004). 한 게이트에 여러 시스템 리뷰가 있으면 가장 덜 나아간 것을 따른다:
 * 반려 > 작성 중 > 검토 중 > 통과. 리뷰가 없으면 예정.
 */
export function gateState(reviews: readonly GateReview[]): GateState {
  if (reviews.length === 0) return 'upcoming'
  if (reviews.every((r) => r.approved)) return 'passed'
  const pending = reviews.filter((r) => !r.approved)
  if (pending.some((r) => r.status === 'rejected')) return 'rejected'
  if (pending.some((r) => r.status === 'draft')) return 'draft'
  return 'in_review'
}

export function gateProgress(
  gates: readonly GateInput[],
  reviews: readonly GateReview[],
  plans: ReadonlyMap<string, string>,
  today: string,
): GateProgress[] {
  return [...gates]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((gate) => {
      const state = gateState(reviews.filter((r) => r.gateId === gate.id))
      const dueOn = plans.get(gate.id) ?? null
      const open = state !== 'passed'
      const daysLeft = dueOn && open ? daysBetween(today, dueOn) : null
      return {
        id: gate.id,
        name: gate.name,
        state,
        dueOn,
        overdue: daysLeft !== null && daysLeft < 0,
        daysLeft,
      }
    })
}

/** 다음 게이트: 통과하지 않은 게이트 가운데 계획 기한이 가장 이른 것, 계획이 없으면 순서상 첫 게이트 */
export function nextGate(progress: readonly GateProgress[]): GateProgress | null {
  const open = progress.filter((g) => g.state !== 'passed')
  const planned = open
    .filter((g) => g.dueOn !== null)
    .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))
  return planned[0] ?? open[0] ?? null
}
