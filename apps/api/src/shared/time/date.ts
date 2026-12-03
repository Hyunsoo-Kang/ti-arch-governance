const KST_OFFSET_MS = 9 * 3_600_000

/** 날짜 칸(YYYY-MM-DD)은 UTC 자정으로 저장하므로 UTC 기준으로 자른다 */
export function isoDay(date: Date): string
export function isoDay(date: Date | null | undefined): string | null
export function isoDay(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null
}

export function kstToday(now: Date = new Date()): string {
  return isoDay(new Date(now.getTime() + KST_OFFSET_MS))
}
