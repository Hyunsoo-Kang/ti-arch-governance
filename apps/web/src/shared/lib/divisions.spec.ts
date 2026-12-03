import { describe, expect, it } from 'vitest'
import { isDivisionCode, isScopeCode, scopeLabelOf } from './divisions'

describe('isDivisionCode / isScopeCode', () => {
  it('부문 코드만 받고, 범위 코드는 COMMON을 뺀다', () => {
    expect(isDivisionCode('COMMON')).toBe(true)
    expect(isDivisionCode('FIN')).toBe(true)
    expect(isDivisionCode('XX')).toBe(false)
    expect(isDivisionCode(undefined)).toBe(false)
    expect(isScopeCode('MOB')).toBe(true)
    expect(isScopeCode('COMMON')).toBe(false)
  })
})

describe('scopeLabelOf', () => {
  const names = { FIN: '금융', AIR: '항공' }

  it('공통이면 공통 문구를 쓴다', () => {
    expect(scopeLabelOf({ kind: 'common' }, names, '전사 공통')).toBe('전사 공통')
  })

  it('부문 이름을 잇고, 이름이 없으면 코드를 쓴다', () => {
    expect(scopeLabelOf({ kind: 'divisions', codes: ['FIN', 'LOG'] }, names, '-')).toBe('금융 · LOG')
    expect(scopeLabelOf({ kind: 'divisions', codes: ['FIN', 'AIR'] }, names, '-', ', ')).toBe('금융, 항공')
  })
})
