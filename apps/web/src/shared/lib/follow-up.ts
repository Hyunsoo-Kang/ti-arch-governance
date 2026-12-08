import type { Schemas } from '@tig/api-client'

export type FollowUpState = Schemas['FollowUpItemDto']['state']
export type FollowUpCounts = Schemas['FollowUpCountsDto']

/** 막대·목록 순서: 앞선 것부터(결정됨 → 리뷰 중 → 초안 → 열림) */
export const STATE_ORDER: readonly FollowUpState[] = ['decided', 'in_review', 'drafting', 'open']

/** 상태 색: 산출물 상태 색을 그대로(결정=승인, 리뷰 중=리뷰, 초안=초안). 열림은 비어 있는 테두리 */
export const STATE_META: Record<FollowUpState, { bar: string; dot: string; text: string }> = {
  decided: { bar: 'bg-st-accepted', dot: 'bg-st-accepted', text: 'text-st-accepted' },
  in_review: { bar: 'bg-st-review', dot: 'bg-st-review', text: 'text-st-review' },
  drafting: { bar: 'bg-st-draft', dot: 'bg-st-draft', text: 'text-st-draft' },
  open: { bar: 'bg-border', dot: 'border-2 border-muted bg-transparent', text: 'text-muted' },
}

export interface Segment {
  state: FollowUpState
  n: number
  /** 막대에서 차지하는 몫(0~100) */
  pct: number
}

/** 쌓은 막대 조각: 0인 상태는 빼고, 몫의 합은 100 */
export function segmentsOf(counts: FollowUpCounts): { total: number; segments: Segment[] } {
  const total = STATE_ORDER.reduce((sum, s) => sum + counts[s], 0)
  if (total === 0) return { total, segments: [] }
  return {
    total,
    segments: STATE_ORDER.filter((s) => counts[s] > 0).map((state) => ({
      state,
      n: counts[state],
      pct: (counts[state] / total) * 100,
    })),
  }
}
