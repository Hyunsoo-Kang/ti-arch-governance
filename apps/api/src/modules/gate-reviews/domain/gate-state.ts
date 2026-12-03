import type { ReviewResult } from './result.js'

export const GATE_STATES = [
  'not_requested',
  'draft',
  'waiting_previous',
  'in_review',
  'rejected',
  'conditional',
  'pass',
  'discarded',
] as const
export type GateState = (typeof GATE_STATES)[number]

export const REVIEW_LIST_STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'discarded'] as const
export type ReviewListStatus = (typeof REVIEW_LIST_STATUSES)[number]

/** 회차 게이트 현황(FR-033)에서 게이트 하나의 상태 */
export function gateStateOf(
  review: { status: string; result: ReviewResult | null } | null,
  waitingPrevious: boolean,
): GateState {
  if (!review) return 'not_requested'
  if (review.status === 'discarded') return 'discarded'
  if (review.result) return review.result
  if (review.status === 'in_review') return 'in_review'
  if (review.status === 'rejected') return 'rejected'
  return waitingPrevious ? 'waiting_previous' : 'draft'
}
