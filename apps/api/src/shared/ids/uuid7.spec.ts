import { describe, expect, it } from 'vitest'
import { uuid7 } from './uuid7.js'

describe('uuid7', () => {
  it('버전 7 형식이고 시간 순서대로 정렬된다', () => {
    const a = uuid7(1_700_000_000_000)
    const b = uuid7(1_700_000_000_001)
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(a < b).toBe(true)
  })
})
