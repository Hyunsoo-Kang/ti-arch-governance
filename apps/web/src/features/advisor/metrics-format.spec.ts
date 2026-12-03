import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dailySeries, kstDay, percent, percentText } from './metrics-format'

describe('percent', () => {
  it('rounds a 0~1 ratio and keeps missing values empty', () => {
    expect(percent(0.456)).toBe(46)
    expect(percent(null)).toBeNull()
    expect(percent(undefined)).toBeNull()
    expect(percentText(null)).toBe('—')
    expect(percentText(46)).toBe('46%')
  })
})

describe('dailySeries', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-10T03:00:00+09:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('fills every KST day up to today, oldest first', () => {
    expect(kstDay(0)).toBe('2026-03-10')
    const series = dailySeries(3, [{ date: '2026-03-09', requests: 4, verifiedRate: 0.5 }])
    expect(series).toEqual([
      { date: '2026-03-08', requests: 0, verifiedRate: null },
      { date: '2026-03-09', requests: 4, verifiedRate: 0.5 },
      { date: '2026-03-10', requests: 0, verifiedRate: null },
    ])
  })
})
