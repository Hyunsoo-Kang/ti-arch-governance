import { describe, expect, it } from 'vitest'
import { divisionScopeFrom, withDivision } from './scope'

describe('divisionScopeFrom', () => {
  it('accepts known division codes only', () => {
    expect(divisionScopeFrom('FIN')).toBe('FIN')
    expect(divisionScopeFrom('fin')).toBeNull()
    expect(divisionScopeFrom(undefined)).toBeNull()
  })
})

describe('withDivision', () => {
  it('adds business divisions and skips COMMON', () => {
    expect(withDivision('/adrs', 'FIN')).toBe('/adrs?division=FIN')
    expect(withDivision('/reviews?open=1', 'AIR')).toBe('/reviews?open=1&division=AIR')
    expect(withDivision('/adrs', 'COMMON')).toBe('/adrs')
  })
})
