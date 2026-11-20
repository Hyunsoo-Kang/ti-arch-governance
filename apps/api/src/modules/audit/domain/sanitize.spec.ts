import { describe, expect, it } from 'vitest'
import { sanitize } from './sanitize.js'

describe('sanitize', () => {
  it('중첩된 민감 키를 제거하고 날짜를 문자열로 바꾼다', () => {
    expect(
      sanitize({ a: 1, code: '1', b: [{ token: 't', c: new Date('2026-01-01T00:00:00Z') }], d: undefined }),
    ).toEqual({ a: 1, b: [{ c: '2026-01-01T00:00:00.000Z' }] })
  })
})
