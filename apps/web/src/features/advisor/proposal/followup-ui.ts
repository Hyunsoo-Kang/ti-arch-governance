/** 056 가정·질문 상태(서버 ITEM_STATUSES와 같은 값) */
export const ASSUMPTION_STATUSES = ['open', 'confirmed', 'changed', 'rejected'] as const
export const QUESTION_STATUSES = ['open', 'answered', 'dropped'] as const
export type ItemStatus = (typeof ASSUMPTION_STATUSES)[number] | (typeof QUESTION_STATUSES)[number]

export const FOLLOWUP_MAX = { assumption: 500, question: 1000, note: 500, instruction: 500, release: 500 }
export const APPLY_SECTIONS_MAX = 10

export const statusesOf = (kind: string): readonly ItemStatus[] =>
  kind === 'assumption' ? ASSUMPTION_STATUSES : QUESTION_STATUSES

/** 본문을 다시 써야 하는 상태: 내용(바뀐 내용·틀린 이유·고객 답)이 있어야 한다 */
export const needsContent = (status: string) =>
  status === 'changed' || status === 'rejected' || status === 'answered'

export const ITEM_TONE: Record<string, string> = {
  open: 'bg-surface-2 text-muted',
  confirmed: 'bg-st-accepted/12 text-st-accepted',
  answered: 'bg-st-accepted/12 text-st-accepted',
  changed: 'bg-st-needs/12 text-st-needs',
  rejected: 'bg-danger/10 text-danger line-through decoration-1',
  dropped: 'bg-surface-2 text-muted line-through decoration-1',
}

/** 상태 배지(줄긋기 없이) */
export const STATUS_CHIP_TONE: Record<string, string> = {
  ...ITEM_TONE,
  rejected: 'bg-danger/10 text-danger',
  dropped: 'bg-surface-2 text-muted',
}
