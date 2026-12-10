import { describe, expect, it } from 'vitest'
import { type CatalogEntry, groupByCategory, inProject, matches, projectOptionsOf } from './catalog-model'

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
  project: null,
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

describe('프로젝트 필터 (067)', () => {
  const eos = { id: 'p1', code: 'EOS', name: '현대화', division: 'FIN' as const, status: 'active' as const }
  const abc = { id: 'p2', code: 'ABC', name: '가나다', division: 'FIN' as const, status: 'active' as const }
  const linked = { ...entry('PRN-TA-0001', '연결'), project: eos }
  const other = { ...entry('PRN-TA-0003', '다른'), project: abc }
  const plain = entry('PRN-TA-0002', '없음')

  it('all·none·부문/코드로 거른다', () => {
    expect([linked, plain].filter((p) => inProject(p, 'all'))).toHaveLength(2)
    expect([linked, plain].filter((p) => inProject(p, 'none'))).toEqual([plain])
    expect([linked, plain].filter((p) => inProject(p, 'FIN/EOS'))).toEqual([linked])
  })

  it('카탈로그에 나온 프로젝트를 겹침 없이 이름순으로', () => {
    const areas = [
      { area: 'TA' as const, principles: [linked, plain, other] },
      { area: 'AA' as const, principles: [linked] },
    ]
    expect(projectOptionsOf(areas).map((p) => p.code)).toEqual(['ABC', 'EOS'])
  })
})
