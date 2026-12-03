/** 천분율(875) → "87.5%" */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? '—' : `${(rate / 10).toFixed(1)}%`
}
