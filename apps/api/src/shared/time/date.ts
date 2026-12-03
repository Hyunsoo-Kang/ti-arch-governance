const KST_OFFSET_MS = 9 * 3_600_000
const DAY_MS = 86_400_000

/** 날짜 칸(YYYY-MM-DD)은 UTC 자정으로 저장하므로 UTC 기준으로 자른다 */
export function isoDay(date: Date): string
export function isoDay(date: Date | null | undefined): string | null
export function isoDay(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null
}

export function kstToday(now: Date = new Date()): string {
  return isoDay(new Date(now.getTime() + KST_OFFSET_MS))
}

/** now가 속한 KST 날짜의 시작(UTC 시각) */
export function kstDayStart(now: Date): Date {
  const kst = now.getTime() + KST_OFFSET_MS
  return new Date(Math.floor(kst / DAY_MS) * DAY_MS - KST_OFFSET_MS)
}

/** KST 날짜(YYYY-MM-DD)의 시작(UTC 시각) */
export const kstDayStartOf = (day: string): Date =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() - KST_OFFSET_MS)

/** 날짜 칸(UTC 자정 저장) 값이 가리키는 KST 날짜의 마지막 초(UTC 시각) */
export const kstDayEnd = (day: Date): Date => new Date(kstDayStartOf(isoDay(day)).getTime() + DAY_MS - 1000)

export const kstMinute = (at: Date): string =>
  new Date(at.getTime() + KST_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ')

export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
