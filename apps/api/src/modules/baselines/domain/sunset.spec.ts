import { describe, expect, it } from 'vitest'
import { kstToday } from '../../../shared/time/date.js'
import { overdueItems } from './sunset.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

describe('퇴출 기한 경과 (FR-006b, data-model BaselineSunsetNotice)', () => {
  const items = [
    item(1, ORACLE, { level: 'sunset', sunsetOn: '2026-11-21' }),
    item(2, JAVA, { level: 'sunset', sunsetOn: '2026-11-22' }),
    item(3, PG, { level: 'standard' }),
  ]

  it('기한이 오늘보다 앞선 퇴출 예정 항목만 고른다(당일은 아직 아님)', () => {
    expect(overdueItems(items, '2026-11-22', new Set()).map((i) => i.no)).toEqual([1])
  })

  it('이미 알린 항목은 다시 고르지 않는다', () => {
    expect(overdueItems(items, '2026-11-23', new Set([1])).map((i) => i.no)).toEqual([2])
  })

  it('오늘 날짜는 KST로 센다', () => {
    expect(kstToday(new Date('2026-11-21T15:30:00Z'))).toBe('2026-11-22')
    expect(kstToday(new Date('2026-11-21T14:59:00Z'))).toBe('2026-11-21')
  })
})
