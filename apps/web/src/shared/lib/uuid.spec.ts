import { describe, expect, it } from 'vitest'
import { isUuid } from './uuid'

describe('isUuid', () => {
  it('UUID 모양만 받는다', () => {
    expect(isUuid('3f2b8c1e-9d4a-4e7b-8c2d-1a2b3c4d5e6f')).toBe(true)
    expect(isUuid('3F2B8C1E-9D4A-4E7B-8C2D-1A2B3C4D5E6F')).toBe(true)
    expect(isUuid('adhoc')).toBe(false)
    expect(isUuid(['3f2b8c1e-9d4a-4e7b-8c2d-1a2b3c4d5e6f'])).toBe(false)
    expect(isUuid(undefined)).toBe(false)
  })
})
