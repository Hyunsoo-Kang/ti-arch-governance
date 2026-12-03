import { describe, expect, it } from 'vitest'
import { citedHref, filledImpacts, hasException } from './body-model'

describe('citedHref', () => {
  it('links ADR and review citations to their version', () => {
    expect(citedHref('ADR-0003@v1')).toBe('/adrs/ADR-0003?v=1')
    expect(citedHref('REV-FIN-0002@v4')).toBe('/reviews/REV-FIN-0002?v=4')
  })

  it('returns null for other citations', () => {
    expect(citedHref('PRN-TA-0001@v1')).toBeNull()
    expect(citedHref('ADR-0003')).toBeNull()
  })
})

describe('body helpers', () => {
  it('keeps only impacts with text', () => {
    expect(filledImpacts({ organization: ' ', technology: 'x', cost: '' })).toEqual(['technology'])
  })

  it('treats blank exceptions as none', () => {
    expect(hasException({ conditions: ' ', process: '' })).toBe(false)
    expect(hasException({ conditions: '', process: 'ask' })).toBe(true)
  })
})
