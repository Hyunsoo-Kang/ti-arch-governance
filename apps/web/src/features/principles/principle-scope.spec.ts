import { describe, expect, it } from 'vitest'
import { scopeText } from './principle-scope'

describe('scopeText', () => {
  const names = { FIN: '금융', AIR: '항공' }

  it('uses the common label for company-wide scope', () => {
    expect(scopeText({ kind: 'common' }, names, '전사 공통')).toBe('전사 공통')
  })

  it('names divisions and falls back to the code', () => {
    expect(scopeText({ kind: 'divisions', codes: ['FIN', 'LOG'] }, names, '-')).toBe('금융 · LOG')
    expect(scopeText({ kind: 'divisions', codes: ['FIN', 'AIR'] }, names, '-', ', ')).toBe('금융, 항공')
  })
})
