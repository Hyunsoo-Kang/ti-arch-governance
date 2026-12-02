import { describe, expect, it } from 'vitest'
import { redact, redactDeep, totalRedactions } from './redaction.js'

describe('개인정보 가림 (007 R8, data-model AiRequest.redactions)', () => {
  it('전화·이메일·주민번호·카드·계좌를 표지로 바꾸고 종류별로 센다', () => {
    const { text, redactions } = redact(
      [
        '담당 홍길동 010-1234-5678, 사무실 02-345-6789, +82 10 9876 5432',
        '메일 hong.gd@example.co.kr',
        '주민 900101-1234567',
        '카드 4111 1111 1111 1111',
        '입금 계좌: 국민은행 123-456-789012',
      ].join('\n'),
    )
    expect(redactions).toEqual({ phone: 3, email: 1, rrn: 1, card: 1, account: 1 })
    expect(text).not.toMatch(/1234-5678|hong\.gd|900101|4111|789012/)
    expect(text).toContain('[가림:전화]')
    expect(text).toContain('계좌: 국민은행 [가림:계좌]')
  })

  it('날짜·버전·산출물 코드·금액·Luhn 실패 숫자는 그대로 둔다', () => {
    const source =
      '2027-01-01 착수, v1.2.3 배포, BSL-TA-0003@v2 #7 준수, 예산 1,200,000,000원, 주문번호 1234567890123, 991301-1234567'
    const { text, redactions } = redact(source)
    expect(totalRedactions(redactions)).toBe(0)
    expect(text).toBe(source)
  })
})

describe('redactDeep (011 판정 전송 전)', () => {
  it('중첩된 문자열을 모두 가리고 키는 그대로 둔다', () => {
    const { value, redactions } = redactDeep({
      'a@b.co': ['연락 010-1234-5678', { note: 'x@y.com' }],
      n: 3,
    })
    expect(value).toEqual({ 'a@b.co': ['연락 [가림:전화]', { note: '[가림:이메일]' }], n: 3 })
    expect(redactions.phone).toBe(1)
    expect(redactions.email).toBe(1)
  })
})
