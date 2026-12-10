import { describe, expect, it } from 'vitest'
import { type ActionableDraft, isFilled, REQUIRED, requiredKeys } from './actionable-draft'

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

describe('requiredKeys (062)', () => {
  it('요구사항 원칙은 요구사항 문장과 세부 요구사항만 필수', () => {
    expect(requiredKeys(true)).toEqual(['statement', 'dos'])
    expect(requiredKeys(false)).toEqual(REQUIRED)
  })
})
