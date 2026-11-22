/** KST 기준 오늘 날짜(YYYY-MM-DD). 퇴출 기한 비교에 쓴다. */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
}
