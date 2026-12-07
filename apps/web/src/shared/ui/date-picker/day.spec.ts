import { describe, expect, it } from 'vitest'
import { endAfterMonths, formatDay, spanDays, toDate, toIso } from './day'

describe('날짜 칸 값', () => {
  it('YYYY-MM-DD를 오가며 없는 날은 거른다', () => {
    expect(toIso(new Date(2026, 11, 7))).toBe('2026-12-07')
    expect(toDate('2026-12-07')?.getDate()).toBe(7)
    expect(toDate('2026-02-30')).toBeUndefined()
    expect(toDate('')).toBeUndefined()
  })

  it('n개월 기간의 마지막 날', () => {
    expect(endAfterMonths('2026-01-15', 3)).toBe('2026-04-14')
    expect(endAfterMonths('2026-01-01', 12)).toBe('2026-12-31')
    expect(endAfterMonths('2026-01-31', 1)).toBe('2026-02-27')
  })

  it('양 끝을 포함한 날 수', () => {
    expect(spanDays('2026-12-07', '2026-12-07')).toBe(1)
    expect(spanDays('2026-03-01', '2026-03-31')).toBe(31)
    expect(spanDays('2026-03-31', '2026-03-01')).toBeUndefined()
  })

  it('요일을 붙여 읽기 쉽게', () => {
    expect(formatDay('2026-12-07')).toBe('2026. 12. 7. (월)')
  })
})
