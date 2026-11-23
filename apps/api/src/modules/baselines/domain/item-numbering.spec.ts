import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { assignNumbers } from './item-numbering.js'
import type { CheckedItem } from './baseline-body.js'
import { item, ORACLE, PG } from './test-items.js'

const unnumbered = (technologyId: string): CheckedItem => ({ ...item(0, technologyId), no: undefined })

describe('항목 번호 (data-model Item.no, Baseline.nextItemNo, FR-005)', () => {
  it('새 항목에만 다음 번호를 주고 기존 번호는 유지한다', () => {
    const fresh = unnumbered(ORACLE)
    const result = assignNumbers([item(2, PG), fresh, fresh], new Set([1, 2]), 3)
    expect(result.items.map((i) => i.no)).toEqual([2, 3, 4])
    expect(result.nextNo).toBe(5)
  })

  it('지운 번호를 다시 쓰지 않는다(다음 번호는 줄지 않음)', () => {
    const fresh = unnumbered(PG)
    expect(assignNumbers([fresh], new Set([1, 2]), 3).items[0]?.no).toBe(3)
  })

  it('모르는 번호·겹치는 번호를 거부한다', () => {
    expect(() => assignNumbers([item(9, PG)], new Set([1]), 2)).toThrow(DomainError)
    expect(() => assignNumbers([item(1, PG), item(1, ORACLE)], new Set([1]), 2)).toThrow(DomainError)
  })
})
