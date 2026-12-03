import type { CmpBody, Judgment } from './cmp-body.js'

export const GRADES = ['compliant', 'partial', 'noncompliant'] as const
export type Grade = (typeof GRADES)[number]

export interface Counts {
  compliant: number
  noncompliant: number
  exception: number
  na: number
  total: number
}

export interface Score {
  /** 천분율(875 = 87.5%). 분모가 0이면 null */
  rate: number | null
  grade: Grade | null
  counts: Counts
}

/**
 * 준수율·등급(research C11, FR-031·FR-032).
 * - 준수율 = (준수 + 예외 승인) ÷ (판정한 항목 − 해당 없음), 소수 첫째 자리에서 반올림한 정수 천분율.
 * - 필수 항목(B-n 포함) 중 미준수가 있으면 미준수 등급, 아니면 기준값 이상 준수·미만 부분 준수.
 * - 판정하지 않은 항목은 분모에 넣지 않는다(미리보기). 승인 시점에는 모든 항목이 판정되어 있다.
 */
export function scoreOf(
  items: readonly { key: string; value: Judgment | null }[],
  options: { requiredKeys: ReadonlySet<string>; threshold: number },
): Score {
  const counts: Counts = { compliant: 0, noncompliant: 0, exception: 0, na: 0, total: items.length }
  for (const item of items) if (item.value) counts[item.value] += 1
  const denominator = counts.compliant + counts.noncompliant + counts.exception
  if (denominator === 0) return { rate: null, grade: null, counts }
  const rate = Math.round(((counts.compliant + counts.exception) * 1000) / denominator)
  const requiredFailed = items.some((i) => i.value === 'noncompliant' && options.requiredKeys.has(i.key))
  const grade: Grade = requiredFailed ? 'noncompliant' : rate >= options.threshold ? 'compliant' : 'partial'
  return { rate, grade, counts }
}

export function scoreOfBody(
  body: CmpBody,
  rule: (key: string) => { required: boolean },
  threshold: number,
): Score {
  return scoreOf(
    body.items.map((i) => ({ key: i.key, value: i.judgment.value })),
    { requiredKeys: new Set(body.items.filter((i) => rule(i.key).required).map((i) => i.key)), threshold },
  )
}

/** 화면 표시(87.5%) */
export const rateText = (rate: number | null): string => (rate === null ? '—' : `${(rate / 10).toFixed(1)}%`)
