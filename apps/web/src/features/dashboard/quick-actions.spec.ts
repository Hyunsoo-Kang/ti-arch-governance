import { describe, expect, it } from 'vitest'
import { quickActions } from './quick-actions'

describe('quickActions', () => {
  it('lists only what the viewer may create, in a fixed order', () => {
    expect(quickActions(['review.create', 'adr.propose'], true).map((a) => a.href)).toEqual([
      '/advisor/new',
      '/adrs/new',
      '/reviews/new',
    ])
  })

  it('is empty without permissions or AI', () => {
    expect(quickActions([], false)).toEqual([])
  })
})
