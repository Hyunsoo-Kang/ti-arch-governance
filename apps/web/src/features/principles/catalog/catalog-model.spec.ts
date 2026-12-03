import { describe, expect, it } from 'vitest'
import { type CatalogEntry, groupByCategory, matches } from './catalog-model'

const entry = (code: string, name: string, statement = ''): CatalogEntry => ({
  code,
  citation: `${code}@v1`,
  name,
  scope: { kind: 'common' },
  bodySchema: 'principle@1',
  statement,
  rationale: '',
  implications: '',
  actionable: null,
  approvedAt: '2026-01-01T00:00:00Z',
  needsReview: false,
})

describe('matches', () => {
  it('finds the needle in code, name or body', () => {
    const p = entry('PRN-TA-0001', 'API 우선', 'REST로 노출한다')
    expect(matches(p, '')).toBe(true)
    expect(matches(p, 'prn-ta')).toBe(true)
    expect(matches(p, 'rest')).toBe(true)
    expect(matches(p, 'grpc')).toBe(false)
  })
})

describe('groupByCategory', () => {
  const a = entry('A', 'a')
  const b = entry('B', 'b')
  const c = entry('C', 'c')

  it('keeps one unnamed group without categories', () => {
    expect(groupByCategory([a, b], [a, b], {}, '기타')).toEqual([{ label: '', entries: [a, b] }])
  })

  it('groups by category and collects the rest under the fallback label', () => {
    expect(groupByCategory([a, b, c], [a, b, c], { A: '보안', C: '보안' }, '기타')).toEqual([
      { label: '보안', entries: [a, c] },
      { label: '기타', entries: [b] },
    ])
  })
})
