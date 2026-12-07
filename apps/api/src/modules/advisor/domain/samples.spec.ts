import { describe, expect, it } from 'vitest'
import { cleanSamples, SAMPLE_LIMITS } from './samples.js'

describe('cleanSamples (047 예시 문장)', () => {
  it('공백을 다듬고 중복·짧은 것·긴 것·글자가 아닌 것을 뺀다', () => {
    const out = cleanSamples({
      chatGeneral: [
        '  Oracle 11g 써도 돼? ',
        'Oracle 11g 써도 돼?',
        'ㅇ',
        42,
        'x'.repeat(200),
        '금융 배치 OS는?',
      ],
      chatPlaceholder: ['가'.repeat(41), '이 결정의 근거는?'],
    })
    expect(out.chatGeneral).toEqual(['Oracle 11g 써도 돼?', '금융 배치 OS는?'])
    expect(out.chatPlaceholder).toEqual(['이 결정의 근거는?'])
    expect(out.rfpRequirement).toEqual([])
  })

  it('칸마다 개수 한도까지만', () => {
    const many = Array.from({ length: 20 }, (_, i) => `질문 ${i}번은?`)
    expect(cleanSamples({ chatAdvice: many }).chatAdvice).toHaveLength(SAMPLE_LIMITS.chatAdvice.max)
  })

  it('모양이 틀린 저장값은 빈 묶음', () => {
    expect(cleanSamples(null).chatGeneral).toEqual([])
    expect(cleanSamples({ chatGeneral: '하나' }).chatGeneral).toEqual([])
  })
})
