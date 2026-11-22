import { describe, expect, it } from 'vitest'
import { effectiveItems, overlappingItems, overrideConflicts } from './effective-items.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

const same = (id: string) => id
const MERGED_PG = '00000000-0000-4000-8000-0000000000ff'
const resolveMerged = (id: string) => (id === MERGED_PG ? PG : id)

describe('유효 항목 (FR-010b, B7)', () => {
  it('기반이 없으면 자기 항목 그대로다', () => {
    expect(effectiveItems(null, [item(1, PG)], same).map((e) => e.origin)).toEqual(['own'])
  })

  it('같은 기술·겹치는 범위면 재정의, 아니면 추가, 나머지 기반 항목은 상속이다', () => {
    const base = [item(1, ORACLE, { level: 'allowed' }), item(2, JAVA, { minVersion: '17' }), item(3, PG)]
    const own = [
      item(1, ORACLE, { level: 'prohibited' }),
      item(2, JAVA, { maxVersion: '11', level: 'allowed' }),
    ]
    const result = effectiveItems(base, own, same)
    expect(result.map((e) => [e.origin, e.item.technologyId, e.item.level])).toEqual([
      ['overridden', ORACLE, 'prohibited'],
      ['inherited', JAVA, 'standard'],
      ['inherited', PG, 'standard'],
      ['added', JAVA, 'allowed'],
    ])
    expect(result[0]?.base?.level).toBe('allowed')
  })

  it('병합된 기술도 같은 기술로 본다', () => {
    const result = effectiveItems([item(1, PG)], [item(1, MERGED_PG, { level: 'assess' })], resolveMerged)
    expect(result.map((e) => e.origin)).toEqual(['overridden'])
  })

  it('기반 항목 하나를 둘 이상이 재정의하면 그 번호들을 돌려준다', () => {
    const base = [item(1, JAVA)]
    const own = [item(4, JAVA, { minVersion: '17' }), item(5, JAVA, { maxVersion: '11' })]
    expect(overrideConflicts(base, own, same)).toEqual([4, 5])
  })

  it('같은 기준선 안에서 같은 기술의 범위가 겹치는 항목 (FR-009)', () => {
    expect(
      overlappingItems([item(1, JAVA, { minVersion: '17' }), item(2, JAVA, { maxVersion: '8' })], same),
    ).toEqual([])
    expect(
      overlappingItems([item(1, JAVA, { minVersion: '17' }), item(2, JAVA, { minVersion: '21' })], same),
    ).toEqual([1, 2])
  })
})
