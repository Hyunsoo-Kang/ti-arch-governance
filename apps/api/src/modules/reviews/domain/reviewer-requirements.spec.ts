import { describe, expect, it } from 'vitest'
import { type ReviewerRequirement, unmetRequirements } from './reviewer-requirements.js'

const fin: ReviewerRequirement = { key: 'BSL-TA-0003', label: 'TA · 금융', area: 'TA', divisions: ['FIN'] }
const common: ReviewerRequirement = {
  key: 'BSL-TA-0001',
  label: 'TA · 전사 공통',
  area: 'TA',
  divisions: ['COMMON'],
}
const members = new Map([
  ['BSL-TA-0003', new Set(['kim', 'lee'])],
  ['BSL-TA-0001', new Set(['park'])],
])

describe('검토자 요건 (ADR-0021)', () => {
  it('요건마다 그 요건을 채우는 검토자가 한 명 이상이어야 한다', () => {
    expect(unmetRequirements([fin, common], ['kim', 'park'], members)).toEqual([])
    expect(unmetRequirements([fin, common], ['kim'], members)).toEqual([common])
  })

  it('요건이 없으면 언제나 충족이고, 지정 목록에 없는(제외된) 검토자는 세지 않는다', () => {
    expect(unmetRequirements([], [], members)).toEqual([])
    expect(unmetRequirements([fin], ['park'], members)).toEqual([fin])
  })
})
