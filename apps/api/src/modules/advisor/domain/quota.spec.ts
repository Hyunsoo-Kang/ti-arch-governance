import { describe, expect, it } from 'vitest'
import { kstDayStart, quotaExceeded, quotaResetAt } from './quota.js'

describe('하루 한도 (data-model AiSettings.daily_limit)', () => {
  it('하루는 한국 시간 자정에 바뀐다', () => {
    // KST 2027-01-01 08:59 = UTC 2026-12-31 23:59
    expect(kstDayStart(new Date('2026-12-31T23:59:00Z')).toISOString()).toBe('2026-12-31T15:00:00.000Z')
    // KST 2027-01-02 00:00 = UTC 2027-01-01 15:00
    expect(kstDayStart(new Date('2027-01-01T15:00:00Z')).toISOString()).toBe('2027-01-01T15:00:00.000Z')
    expect(quotaResetAt(new Date('2027-01-01T14:59:59Z')).toISOString()).toBe('2027-01-01T15:00:00.000Z')
  })
  it('한도에 닿으면 넘는다', () => {
    expect(quotaExceeded(19, 20)).toBe(false)
    expect(quotaExceeded(20, 20)).toBe(true)
  })
})
