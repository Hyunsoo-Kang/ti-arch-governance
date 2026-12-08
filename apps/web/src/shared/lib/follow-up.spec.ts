import { describe, expect, it } from 'vitest'
import { segmentsOf } from './follow-up'

describe('segmentsOf (050)', () => {
  it('앞선 상태부터, 0인 상태는 빼고 몫의 합은 100', () => {
    const { total, segments } = segmentsOf({ open: 2, drafting: 0, in_review: 1, decided: 1 })
    expect(total).toBe(4)
    expect(segments.map((s) => [s.state, s.n, s.pct])).toEqual([
      ['decided', 1, 25],
      ['in_review', 1, 25],
      ['open', 2, 50],
    ])
  })
  it('정할 것이 없으면 빈 막대', () => {
    expect(segmentsOf({ open: 0, drafting: 0, in_review: 0, decided: 0 })).toEqual({ total: 0, segments: [] })
  })
})
