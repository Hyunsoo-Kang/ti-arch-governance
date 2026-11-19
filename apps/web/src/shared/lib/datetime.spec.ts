import { describe, expect, it } from 'vitest'
import { formatKstDate, formatKstDateTime } from './datetime'

describe('KST 표시 (FR-036)', () => {
  it('UTC 시각을 한국 시간으로 표시한다', () => {
    expect(formatKstDateTime('2026-11-19T15:30:00Z')).toBe('2026-11-20 00:30')
    expect(formatKstDate('2026-11-19T15:30:00Z')).toBe('2026-11-20')
  })
})
