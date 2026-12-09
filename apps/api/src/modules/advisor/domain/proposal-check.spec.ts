import { describe, expect, it } from 'vitest'
import { baselineFindings, numberFindings, replaceSectionFindings, uncoveredFindings } from './proposal-check.js'

describe('제안 점검 (054 명세 3)', () => {
  const judgment = (over: Partial<Parameters<typeof baselineFindings>[0][number]> = {}) => ({
    sectionKey: 'data',
    name: 'Oracle Database 11g',
    verdict: 'forbidden',
    item: 'BSL-TA-0001@v1 #3',
    versionLabel: null,
    ...over,
  })

  it('금지·퇴출만 지적하고, 같은 장 같은 항목은 한 번', () => {
    const found = baselineFindings(
      [judgment(), judgment(), judgment({ verdict: 'standard' }), judgment({ sectionKey: 'compute', verdict: 'sunset' })],
      new Map(),
    )
    expect(found.map((f) => [f.sectionKey, f.citation])).toEqual([
      ['data', 'BSL-TA-0001@v1 #3'],
      ['compute', 'BSL-TA-0001@v1 #3'],
    ])
    expect(found[0]?.message).toContain('금지')
  })

  it('승인된 예외 ADR이 덮으면 그 ADR을 붙인다', () => {
    const [f] = baselineFindings([judgment()], new Map([['BSL-TA-0001@v1 #3', 'ADR-0006@v1']]))
    expect(f).toMatchObject({ exceptionAdr: 'ADR-0006@v1' })
    expect(f?.message).toContain('ADR-0006')
  })

  it('미대응 행만 지적한다', () => {
    expect(
      uncoveredFindings([
        { requirementId: 'PER-3', title: '자원', status: 'unmet', sectionKey: null, note: '없음' },
        { requirementId: 'PER-1', title: '성능', status: 'met', sectionKey: 'compute', note: '' },
      ]).map((f) => f.message),
    ).toEqual(['PER-3 자원: 없음'])
  })

  it('다시 쓴 장의 지적만 바꾸고 미대응은 새로 계산, 키는 다시 매긴다', () => {
    const previous = numberFindings([
      { kind: 'unsupported_fact', sectionKey: 'compute', quote: 'q', message: '옛 지적', citation: null },
      { kind: 'principle_conflict', sectionKey: 'data', quote: 'q', message: '다른 장', citation: 'PRN-TA-0001@v1' },
      { kind: 'uncovered', sectionKey: null, quote: null, message: '옛 미대응', citation: null },
    ])
    const next = replaceSectionFindings(
      previous,
      'compute',
      [{ kind: 'adr_conflict', sectionKey: 'compute', quote: 'q', message: '새 지적', citation: null }],
      [],
    )
    expect(next.map((f) => [f.key, f.message])).toEqual([
      ['F-1', '다른 장'],
      ['F-2', '새 지적'],
    ])
  })
})
