import { describe, expect, it } from 'vitest'
import {
  canBeBase,
  type DocumentScope,
  scopeApplies,
  scopeCovers,
  scopeRank,
  unionClients,
  unionDivisions,
} from './document-scope.js'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const common: DocumentScope = { kind: 'common' }
const fin: DocumentScope = { kind: 'divisions', codes: ['FIN'] }
const air: DocumentScope = { kind: 'divisions', codes: ['AIR'] }
const clientA: DocumentScope = { kind: 'clients', ids: [A], codes: ['FIN'] }
const clientB: DocumentScope = { kind: 'clients', ids: [B], codes: ['FIN'] }

describe('unionDivisions', () => {
  it('부문 범위들의 합집합을 낸다', () => {
    expect(
      unionDivisions([
        { kind: 'divisions', codes: ['FIN'] },
        { kind: 'divisions', codes: ['AIR', 'FIN'] },
      ]),
    ).toEqual(['FIN', 'AIR'])
  })

  it('전사 공통이 섞이거나 범위가 없으면 전사 공통만 남긴다', () => {
    expect(unionDivisions([{ kind: 'common' }, { kind: 'divisions', codes: ['FIN'] }])).toEqual(['COMMON'])
    expect(unionDivisions([])).toEqual(['COMMON'])
  })

  it('고객사 범위는 고객사 부문으로 보인다', () => {
    expect(unionDivisions([clientA, air])).toEqual(['FIN', 'AIR'])
    expect(unionClients([clientA, clientB, fin])).toEqual([A, B])
  })
})

describe('scopeApplies (053)', () => {
  const ctx = { divisions: ['FIN'] as const, clientIds: [A] }
  it('공통·같은 부문·같은 고객사만 적용하고, 같은 부문의 다른 고객사는 적용하지 않는다', () => {
    expect(scopeApplies(common, ctx)).toBe(true)
    expect(scopeApplies(fin, ctx)).toBe(true)
    expect(scopeApplies(air, ctx)).toBe(false)
    expect(scopeApplies(clientA, ctx)).toBe(true)
    expect(scopeApplies(clientB, ctx)).toBe(false)
    expect(scopeApplies(clientA, { divisions: ['FIN'], clientIds: [] })).toBe(false)
  })

  it('좁은 범위가 이긴다', () => {
    expect([common, clientA, fin].sort((x, y) => scopeRank(y) - scopeRank(x))).toEqual([clientA, fin, common])
  })
})

describe('scopeCovers (053)', () => {
  it('고객사 기준선은 공통·그 부문·같은 고객사 원칙이 덮는다', () => {
    expect(scopeCovers(common, clientA)).toBe(true)
    expect(scopeCovers(fin, clientA)).toBe(true)
    expect(scopeCovers(air, clientA)).toBe(false)
    expect(scopeCovers(clientA, clientA)).toBe(true)
    expect(scopeCovers(clientB, clientA)).toBe(false)
  })

  it('고객사 원칙은 부문·공통 기준선을 덮지 않는다', () => {
    expect(scopeCovers(clientA, fin)).toBe(false)
    expect(scopeCovers(clientA, common)).toBe(false)
    expect(scopeCovers(fin, common)).toBe(false)
  })
})

describe('canBeBase (053)', () => {
  it('부문 기준선은 공통만, 고객사 기준선은 공통·그 부문 기준선을 기반으로 둔다', () => {
    expect(canBeBase(common, fin)).toBe(true)
    expect(canBeBase(fin, fin)).toBe(false)
    expect(canBeBase(common, clientA)).toBe(true)
    expect(canBeBase(fin, clientA)).toBe(true)
    expect(canBeBase(air, clientA)).toBe(false)
    expect(canBeBase(clientB, clientA)).toBe(false)
    expect(canBeBase(common, common)).toBe(false)
  })
})
