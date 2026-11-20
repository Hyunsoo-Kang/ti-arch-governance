import { describe, expect, it } from 'vitest'
import { isCompanyEmail, normalizeEmail } from './email-domain.js'

const domains = ['example.com', 'corp.example.co.kr']

describe('회사 이메일 판정 (FR-001)', () => {
  it('공백과 대소문자를 정규화한다', () => {
    expect(normalizeEmail('  Kim.HS@Example.COM ')).toBe('kim.hs@example.com')
  })
  it('허용 도메인만 통과한다', () => {
    expect(isCompanyEmail('kim@example.com', domains)).toBe(true)
    expect(isCompanyEmail('kim@CORP.example.co.kr', domains)).toBe(true)
    expect(isCompanyEmail('kim@gmail.com', domains)).toBe(false)
  })
  it('하위 도메인이나 비슷한 도메인은 허용하지 않는다', () => {
    expect(isCompanyEmail('kim@mail.example.com', domains)).toBe(false)
    expect(isCompanyEmail('kim@evilexample.com', domains)).toBe(false)
    expect(isCompanyEmail('kim@example.com.evil.io', domains)).toBe(false)
  })
  it('형식이 잘못된 주소는 거부한다', () => {
    expect(isCompanyEmail('kim@@example.com', domains)).toBe(false)
    expect(isCompanyEmail('@example.com', domains)).toBe(false)
  })
})
