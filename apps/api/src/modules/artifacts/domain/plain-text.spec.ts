import { describe, expect, it } from 'vitest'
import { PlainTextExtractors } from './plain-text.js'

describe('본문 평문 추출', () => {
  it('등록이 없으면 본문의 문자열을 모두 모은다', () => {
    const text = new PlainTextExtractors().textOf('ADR', {
      title: '브로커',
      summary: '요약',
      body: { context: '맥락', options: ['Kafka', { name: 'RabbitMQ' }], count: 3 },
    })
    expect(text).toBe('브로커 요약 맥락 Kafka RabbitMQ')
  })

  it('유형별 추출 함수를 쓴다', () => {
    const extractors = new PlainTextExtractors()
    extractors.register('PRN', (body) => `서술 ${(body as { statement: string }).statement}`)
    expect(extractors.textOf('PRN', { title: '이름', summary: '', body: { statement: '본문' } })).toBe(
      '이름 서술 본문',
    )
  })
})
