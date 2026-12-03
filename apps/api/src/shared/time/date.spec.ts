import { describe, expect, it } from 'vitest'
import { isoDay, kstDayEnd, kstDayStart, kstDayStartOf, kstMinute, kstToday } from './date.js'

describe('KST 날짜 도우미', () => {
  it('UTC 15시 이후는 KST 다음 날', () => {
    expect(kstToday(new Date('2026-11-20T14:59:59Z'))).toBe('2026-11-20')
    expect(kstToday(new Date('2026-11-20T15:00:00Z'))).toBe('2026-11-21')
  })

  it('KST 날짜의 시작은 전날 UTC 15시', () => {
    expect(kstDayStartOf('2026-11-21').toISOString()).toBe('2026-11-20T15:00:00.000Z')
    expect(kstDayStart(new Date('2026-11-20T16:00:00Z')).toISOString()).toBe('2026-11-20T15:00:00.000Z')
  })

  it('날짜 칸의 KST 마지막 초', () => {
    expect(kstDayEnd(new Date('2026-11-21T00:00:00Z')).toISOString()).toBe('2026-11-21T14:59:59.000Z')
  })

  it('KST 분 단위 표기', () => {
    expect(kstMinute(new Date('2026-11-20T15:30:12Z'))).toBe('2026-11-21 00:30')
  })

  it('isoDay는 UTC 기준', () => {
    expect(isoDay(new Date('2026-11-20T23:00:00Z'))).toBe('2026-11-20')
    expect(isoDay(null)).toBeNull()
  })
})
