import { describe, expect, it } from 'vitest'
import { monthOf, periodText } from './cycle-choice'

describe('cycle-choice', () => {
  it('날짜를 연-월로 줄인다', () => {
    expect(monthOf('2027-01-15')).toBe('2027.01')
    expect(monthOf(null)).toBe('')
  })

  it('기간은 있는 끝만 잇는다', () => {
    expect(periodText('2027.01', '2027.06')).toBe('2027.01 – 2027.06')
    expect(periodText('2027.01', '')).toBe('2027.01')
    expect(periodText('', '')).toBe('')
  })
})
