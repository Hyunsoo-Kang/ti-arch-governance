/** KST 기준 오늘(YYYY-MM-DD) */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
}

/** 두 날짜(YYYY-MM-DD) 사이 일수: to − from */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export interface PeriodProgress {
  /** 시작~종료 중 지난 비율(0~100). 시작·종료가 없으면 null */
  elapsedPct: number | null
  /** 종료까지 남은 일수(지났으면 음수). 종료가 없으면 null */
  daysLeft: number | null
  /** 진행 중인데 종료일이 지났다 */
  overrun: boolean
}

export function periodProgress(
  period: { startsOn: string | null; endsOn: string | null; active: boolean },
  today: string,
): PeriodProgress {
  const daysLeft = period.endsOn ? daysBetween(today, period.endsOn) : null
  let elapsedPct: number | null = null
  if (period.startsOn && period.endsOn) {
    const total = Math.max(1, daysBetween(period.startsOn, period.endsOn))
    const done = daysBetween(period.startsOn, today)
    elapsedPct = Math.min(100, Math.max(0, Math.round((done / total) * 100)))
  }
  return { elapsedPct, daysLeft, overrun: period.active && daysLeft !== null && daysLeft < 0 }
}
