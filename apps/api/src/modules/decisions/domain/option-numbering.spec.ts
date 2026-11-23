import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { assignOptionNumbers, resolveDecisionKey } from './option-numbering.js'

const opt = (no?: number) => ({ no, name: `대안${no ?? '새'}`, description: '', pros: [], cons: [] })

describe('대안 번호 (data-model Option.no, Adr.nextOptionNo)', () => {
  it('새 대안에만 다음 번호를 주고 기존 번호는 유지하며 지운 번호는 다시 쓰지 않는다', () => {
    const result = assignOptionNumbers([opt(2), opt(), opt()], new Set([1, 2]), 3)
    expect(result.options.map((o) => o.no)).toEqual([2, 3, 4])
    expect(result.nextNo).toBe(5)
  })

  it('모르는 번호·겹치는 번호를 거부한다', () => {
    expect(() => assignOptionNumbers([opt(9)], new Set([1]), 2)).toThrow(DomainError)
    expect(() => assignOptionNumbers([opt(1), opt(1)], new Set([1]), 2)).toThrow(DomainError)
  })

  it('결정 키는 기존 대안 번호 또는 새 대안의 위치로 대안 번호를 가리킨다', () => {
    const inputs = [opt(1), opt()]
    const { options } = assignOptionNumbers(inputs, new Set([1]), 5)
    expect(resolveDecisionKey('no:1', options, inputs)).toBe(1)
    expect(resolveDecisionKey('index:1', options, inputs)).toBe(5)
    expect(() => resolveDecisionKey('no:7', options, inputs)).toThrow(DomainError)
    expect(() => resolveDecisionKey('index:4', options, inputs)).toThrow(DomainError)
    expect(() => resolveDecisionKey('2', options, inputs)).toThrow(DomainError)
  })
})
