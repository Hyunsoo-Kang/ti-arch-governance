import { describe, expect, it } from 'vitest'
import { type ActionableDraft, isFilled, REQUIRED } from './actionable-draft'

const empty: ActionableDraft = {
  statement: '',
  problem: '',
  benefits: [],
  dos: [],
  donts: [],
  checks: [],
  exceptions: { conditions: '', process: '' },
  impacts: { organization: '', technology: '', cost: '' },
  response: { goal: '', strategies: [], tasks: [], risks: [] },
}

describe('isFilled', () => {
  it('treats blank text and blank list items as empty', () => {
    const draft = { ...empty, statement: '  ', benefits: [' '] }
    expect(REQUIRED.filter((key) => isFilled(draft, key))).toEqual([])
  })

  it('counts a section once any part has text', () => {
    const draft = { ...empty, problem: 'p', dos: ['', 'do'], impacts: { ...empty.impacts, cost: 'c' } }
    expect(REQUIRED.filter((key) => isFilled(draft, key))).toEqual(['problem', 'dos', 'impacts'])
  })
})
