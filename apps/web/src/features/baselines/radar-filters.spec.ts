import { describe, expect, it } from 'vitest'
import { radarFiltersFrom, radarQueryString } from './radar-filters'

describe('radarFiltersFrom', () => {
  it('모르는 영역·부문은 전체로 둔다', () => {
    expect(radarFiltersFrom({ area: 'XX', division: 'ZZZ' }, ['FIN'])).toEqual({
      area: 'all',
      division: 'all',
      clientId: null,
    })
    expect(radarFiltersFrom({ area: 'TA', division: 'FIN' }, ['FIN'])).toEqual({
      area: 'TA',
      division: 'FIN',
      clientId: null,
    })
  })
})

describe('radarQueryString', () => {
  it('전체는 주소에 싣지 않는다', () => {
    expect(radarQueryString({ area: 'all', division: 'all' })).toBe('')
    expect(radarQueryString({ area: 'AA', division: 'FIN' })).toBe('area=AA&division=FIN')
    expect(radarQueryString({ area: 'all', division: 'FIN', clientId: 'c1' })).toBe(
      'division=FIN&clientId=c1',
    )
  })
})
