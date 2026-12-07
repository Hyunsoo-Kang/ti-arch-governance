/** 날짜 칸은 값을 'YYYY-MM-DD' 문자열로 주고받는다(API·폼과 같은 모양). 달력 안에서만 로컬 Date로 바꾼다 */
export type IsoDay = string

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/

export function toDate(day: IsoDay): Date | undefined {
  const m = ISO.exec(day)
  if (!m) return undefined
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return toIso(date) === day ? date : undefined
}

export function toIso(date: Date): IsoDay {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 시작일부터 n개월 기간의 마지막 날(2026-01-15 + 3개월 → 2026-04-14). 달 끝은 그 달 마지막 날로 맞춘다 */
export function endAfterMonths(start: IsoDay, months: number): IsoDay | undefined {
  const s = toDate(start)
  if (!s) return undefined
  const target = new Date(s.getFullYear(), s.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(s.getDate(), lastDay))
  target.setDate(target.getDate() - 1)
  return toIso(target)
}

/** 두 날짜를 모두 포함한 날 수(같은 날이면 1) */
export function spanDays(start: IsoDay, end: IsoDay): number | undefined {
  const s = toDate(start)
  const e = toDate(end)
  if (!s || !e || e < s) return undefined
  return (
    Math.round(
      (Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()) -
        Date.UTC(s.getFullYear(), s.getMonth(), s.getDate())) /
        86_400_000,
    ) + 1
  )
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']

/** 2026. 12. 7. (월) */
export function formatDay(day: IsoDay): string {
  const d = toDate(day)
  if (!d) return ''
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. (${WEEKDAY[d.getDay()]})`
}
