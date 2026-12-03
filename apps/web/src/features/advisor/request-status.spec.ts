import { describe, expect, it } from 'vitest'
import { isRunning, REQUEST_STEPS, stepPosition } from './request-status'

describe('isRunning', () => {
  it('treats queued·scoping·researching·verifying as running', () => {
    expect(isRunning('queued')).toBe(true)
    expect(isRunning('verifying')).toBe(true)
    expect(isRunning('awaiting_scope')).toBe(false)
    expect(isRunning('completed')).toBe(false)
    expect(isRunning(undefined)).toBe(false)
  })
})

describe('stepPosition', () => {
  it('places each status on the four-step track', () => {
    expect(stepPosition('queued', 0)).toEqual({ at: 0, mode: 'run' })
    expect(stepPosition('awaiting_scope', 0)).toEqual({ at: 0, mode: 'wait' })
    expect(stepPosition('verifying', 3)).toEqual({ at: 2, mode: 'run' })
    expect(stepPosition('completed', 3)).toEqual({ at: REQUEST_STEPS.length, mode: 'run' })
  })

  it('fails at research once a tool was called', () => {
    expect(stepPosition('failed', 0)).toEqual({ at: 0, mode: 'failed' })
    expect(stepPosition('failed', 2)).toEqual({ at: 1, mode: 'failed' })
  })
})
