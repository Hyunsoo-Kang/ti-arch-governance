import { describe, expect, it } from 'vitest'
import { maskPhone, normalizeKoreanMobile } from './phone.js'

describe('휴대폰 번호', () => {
  it('여러 입력 형식을 국제 형식으로 바꾼다', () => {
    expect(normalizeKoreanMobile('010-1234-5678')).toBe('+821012345678')
    expect(normalizeKoreanMobile('01012345678')).toBe('+821012345678')
    expect(normalizeKoreanMobile('+82 10 1234 5678')).toBe('+821012345678')
    expect(normalizeKoreanMobile('011-123-4567')).toBe('+82111234567')
  })
  it('휴대폰 번호가 아니면 거부한다', () => {
    expect(normalizeKoreanMobile('02-123-4567')).toBeNull()
    expect(normalizeKoreanMobile('010-12')).toBeNull()
    expect(normalizeKoreanMobile('abc')).toBeNull()
  })
  it('가운데를 가려서 보여 준다', () => {
    expect(maskPhone('+821012345678')).toBe('010-****-5678')
  })
})
