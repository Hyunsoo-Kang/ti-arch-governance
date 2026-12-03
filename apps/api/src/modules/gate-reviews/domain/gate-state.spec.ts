import { describe, expect, it } from 'vitest'
import { gateStateOf } from './gate-state.js'

describe('gateStateOf', () => {
  it('리뷰가 없으면 not_requested', () => {
    expect(gateStateOf(null, true)).toBe('not_requested')
  })

  it('폐기가 결과보다 앞선다', () => {
    expect(gateStateOf({ status: 'discarded', result: 'pass' }, false)).toBe('discarded')
  })

  it('결과가 있으면 결과', () => {
    expect(gateStateOf({ status: 'approved', result: 'conditional' }, false)).toBe('conditional')
  })

  it.each([
    ['in_review', false, 'in_review'],
    ['rejected', true, 'rejected'],
    ['draft', true, 'waiting_previous'],
    ['draft', false, 'draft'],
  ] as const)('%s(앞 게이트 대기=%s) → %s', (status, waiting, expected) => {
    expect(gateStateOf({ status, result: null }, waiting)).toBe(expected)
  })
})
