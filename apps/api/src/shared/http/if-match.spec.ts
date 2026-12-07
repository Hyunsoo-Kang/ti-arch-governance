import { describe, expect, it } from 'vitest'
import { lockOf, requireIfMatch } from './if-match.js'

describe('lockOf', () => {
  it('따옴표 ETag를 잠금 번호로 읽는다', () => {
    expect(lockOf('"3"')).toBe(3)
    expect(lockOf('7')).toBe(7)
  })

  it('없거나 숫자가 아니면 거부한다', () => {
    expect(() => lockOf(undefined)).toThrow('If-Match 헤더가 필요합니다')
    expect(() => lockOf('')).toThrow('If-Match 헤더가 필요합니다')
    expect(() => lockOf('"abc"')).toThrow('If-Match 헤더가 필요합니다')
  })
})

describe('requireIfMatch', () => {
  it('값을 그대로 돌려주고 없으면 거부한다', () => {
    expect(requireIfMatch('W/"x"')).toBe('W/"x"')
    expect(() => requireIfMatch(undefined)).toThrow('If-Match 헤더가 필요합니다')
  })
})
