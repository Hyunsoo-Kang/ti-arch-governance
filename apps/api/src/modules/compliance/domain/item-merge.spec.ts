import { describe, expect, it } from 'vitest'
import { type CmpBody, CMP_SCHEMA, emptyItem } from './cmp-body.js'
import { mergeJudgment, mergeSelf } from './item-merge.js'

const body = (): CmpBody => ({
  schema: CMP_SCHEMA,
  technologies: [],
  removedTechnologies: [],
  baselineItems: [],
  nextBaselineNo: 1,
  items: [emptyItem('K-1'), { ...emptyItem('K-2'), prefill: { from: 'CMP-0001@v1', expired: false } }],
})

describe('mergeSelf', () => {
  it('들어온 항목의 자가 점검만 덮어쓰고 빠진 칸은 빈 값으로 채운다', () => {
    const next = mergeSelf(body(), [{ key: 'K-1', self: { answer: 'met' } }])
    expect(next.items[0]?.self).toEqual({ answer: 'met', note: '', links: [], citations: [] })
    expect(next.items[1]).toEqual(body().items[1])
  })

  it('알 수 없는 항목 키는 거부한다', () => {
    expect(() => mergeSelf(body(), [{ key: 'K-9', self: { answer: 'met' } }])).toThrow()
  })
})

describe('mergeJudgment', () => {
  it('판정을 덮어쓰고 미리 채움 안내를 지운다', () => {
    const next = mergeJudgment(body(), [{ key: 'K-2', judgment: { value: 'compliant' } }])
    expect(next.items[1]?.judgment).toEqual({ value: 'compliant', note: '', citations: [] })
    expect(next.items[1]?.prefill).toBeUndefined()
  })

  it('예외 입력: adr은 버전 인용으로, own은 사유를 다듬고, null은 지우며, 생략하면 유지한다', () => {
    const adr = mergeJudgment(body(), [
      { key: 'K-1', exception: { kind: 'adr', adr: { code: 'ADR-0046', versionNo: 2, target: 'version' } } },
    ])
    expect(adr.items[0]?.exception).toEqual({ kind: 'adr', adr: 'ADR-0046@v2' })
    const own = mergeJudgment(adr, [
      { key: 'K-1', exception: { kind: 'own', reason: '  레거시 유지 필요  ', expiresOn: '2027-01-01' } },
    ])
    expect(own.items[0]?.exception).toEqual({
      kind: 'own',
      reason: '레거시 유지 필요',
      expiresOn: '2027-01-01',
    })
    expect(mergeJudgment(own, [{ key: 'K-1' }]).items[0]?.exception).toEqual(own.items[0]?.exception)
    expect(mergeJudgment(own, [{ key: 'K-1', exception: null }]).items[0]?.exception).toBeNull()
  })
})
