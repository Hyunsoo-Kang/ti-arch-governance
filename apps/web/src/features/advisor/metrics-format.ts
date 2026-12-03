import { kstToday } from '@/shared/lib/datetime'

const DAY_MS = 86_400_000

/** 한국 시간 기준 오늘에서 `offset`일 전 날짜(YYYY-MM-DD) */
export const kstDay = (offset: number) => kstToday(new Date(Date.now() - offset * DAY_MS))

export const percent = (v: number | null | undefined) =>
  v === null || v === undefined ? null : Math.round(v * 100)

export const percentText = (v: number | null) => (v === null ? '—' : `${v}%`)

export type DailyPoint = { date: string; requests: number; verifiedRate: number | null }

/** 오늘까지 `days`일을 빠짐없이 채운다(요청이 없던 날은 0) */
export function dailySeries(
  days: number,
  daily: readonly { date: string; requests: number; verifiedRate: number | null }[],
): DailyPoint[] {
  return Array.from({ length: days }, (_, i) => {
    const date = kstDay(days - 1 - i)
    const hit = daily.find((d) => d.date === date)
    return { date, requests: hit?.requests ?? 0, verifiedRate: hit?.verifiedRate ?? null }
  })
}
