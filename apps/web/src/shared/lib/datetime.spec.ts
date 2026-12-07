import { describe, expect, it } from 'vitest'
import { formatKstDate, formatKstDateTime, formatRelative, type RelativeTimeText } from './datetime'

describe('KST 표시 (FR-036)', () => {
  it('UTC 시각을 한국 시간으로 표시한다', () => {
    expect(formatKstDateTime('2026-11-19T15:30:00Z')).toBe('2026-11-20 00:30')
    expect(formatKstDate('2026-11-19T15:30:00Z')).toBe('2026-11-20')
  })
})

describe('formatRelative', () => {
  const now = new Date('2026-11-20T12:00:00Z')
  const text: RelativeTimeText = (key, { n }) => `${key}:${n}`
  it('가까운 시각은 상대로, 일주일이 넘으면 날짜로 보여 준다', () => {
    expect(formatRelative('2026-11-20T11:59:40Z', text, now)).toBe('justNow:0')
    expect(formatRelative('2026-11-20T11:45:00Z', text, now)).toBe('minutesAgo:15')
    expect(formatRelative('2026-11-20T09:00:00Z', text, now)).toBe('hoursAgo:3')
    expect(formatRelative('2026-11-18T12:00:00Z', text, now)).toBe('daysAgo:2')
    expect(formatRelative('2026-11-01T00:00:00Z', text, now)).toBe('2026-11-01')
  })
})
