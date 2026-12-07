import { daysBetween } from '@tig/rules'

const KST = 'Asia/Seoul'
const KST_OFFSET_MS = 9 * 3_600_000
const DAY_MS = 86_400_000

const dateTimeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function parts(format: Intl.DateTimeFormat, value: Date): Record<string, string> {
  return Object.fromEntries(format.formatToParts(value).map((p) => [p.type, p.value]))
}

export function formatKstDateTime(iso: string | Date): string {
  const p = parts(dateTimeFormat, new Date(iso))
  return `${p['year']}-${p['month']}-${p['day']} ${p['hour']}:${p['minute']}`
}

export function formatKstDate(iso: string | Date): string {
  const p = parts(dateFormat, new Date(iso))
  return `${p['year']}-${p['month']}-${p['day']}`
}

/** `common.time` 번역기. 화면은 useTranslations('common.time')·getTranslations('common.time')을 넘긴다 */
export type RelativeTimeText = (
  key: 'justNow' | 'minutesAgo' | 'hoursAgo' | 'daysAgo',
  values: { n: number },
) => string

export function formatRelative(iso: string | Date, text: RelativeTimeText, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return text('justNow', { n: 0 })
  if (minutes < 60) return text('minutesAgo', { n: minutes })
  if (minutes < 24 * 60) return text('hoursAgo', { n: Math.floor(minutes / 60) })
  if (minutes < 7 * 24 * 60) return text('daysAgo', { n: Math.floor(minutes / (24 * 60)) })
  return formatKstDate(iso)
}

/** 시:분(KST, 24시간) */
export function formatKstTime(iso: string | Date): string {
  return formatKstDateTime(iso).slice(11)
}

/** KST 오늘(YYYY-MM-DD) */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10)
}

/** KST 오늘부터 `date`(YYYY-MM-DD)까지 남은 날 */
export function daysFromKstToday(date: string): number {
  return daysBetween(kstToday(), date)
}

/** KST 달력 날짜 번호(자정 기준으로 하루가 바뀐다) */
export function kstDay(ms: number): number {
  return Math.floor((ms + KST_OFFSET_MS) / DAY_MS)
}

/** 그날 KST 자정(ms) */
export function kstMidnight(ms: number): number {
  return kstDay(ms) * DAY_MS - KST_OFFSET_MS
}
