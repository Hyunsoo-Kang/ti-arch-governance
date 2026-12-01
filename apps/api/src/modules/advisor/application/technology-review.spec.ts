import { describe, expect, it } from 'vitest'
import { techCandidates } from './technology-review.js'
import { verdictOf } from './tools/research-tools.js'

describe('기술 판정 (FR-003)', () => {
  it('요구사항에서 낱말·두 낱말 묶음을 후보로 뽑는다', () => {
    const c = techCandidates('정산 배치를 Rocky Linux와 Oracle DB 19c로')
    expect(c).toEqual(expect.arrayContaining(['Rocky', 'Rocky Linux', 'Oracle', 'Oracle DB', '19c']))
  })

  it('기준선 수준을 판정으로 바꾼다', () => {
    expect(verdictOf(undefined)).toBe('unknown')
    expect(verdictOf({ level: 'prohibited', sunsetPassed: false })).toBe('forbidden')
    expect(verdictOf({ level: 'sunset', sunsetPassed: true })).toBe('sunset_overdue')
    expect(verdictOf({ level: 'sunset', sunsetPassed: false })).toBe('sunset')
    expect(verdictOf({ level: 'standard', sunsetPassed: false })).toBe('standard')
  })
})
