import type { Schemas } from '@tig/api-client'
import { describe, expect, it } from 'vitest'
import { consequencesText, decisionText, linesText, optionsText } from './adr-text'

type Version = Schemas['AdrVersionDto']

const labels = { pros: '장점', cons: '단점', chosen: '결정' }
const version = (patch: Partial<Version>): Version =>
  ({
    options: [
      { no: 1, name: 'Kafka', description: '이벤트 발행', pros: ['느슨한 결합'], cons: ['운영 부담'] },
      { no: 2, name: 'REST', description: '', pros: [], cons: ['장애 전파'] },
    ],
    decision: { optionNo: 1, optionName: 'Kafka', rationale: '처리량' },
    consequences: { positive: ['독립 배포'], negative: [], risks: ['토픽 설계'] },
    ...patch,
  }) as Version

describe('ADR 버전 비교용 글(T039)', () => {
  it('목록은 줄마다 "- "를 붙인다', () => {
    expect(linesText(['a', 'b'])).toBe('- a\n- b')
    expect(linesText([])).toBe('')
  })

  it('대안은 번호·이름·결정 표시·설명·장단점을 순서대로 적고, 빈 항목은 뺀다', () => {
    expect(optionsText(version({}), labels)).toBe(
      [
        '1. Kafka (결정)\n이벤트 발행\n장점\n- 느슨한 결합\n단점\n- 운영 부담',
        '2. REST\n단점\n- 장애 전파',
      ].join('\n\n'),
    )
  })

  it('대안 추가·삭제와 결정 변경이 글 차이로 드러난다', () => {
    const before = optionsText(version({}), labels)
    const added = optionsText(
      version({
        options: [...version({}).options, { no: 3, name: 'gRPC', description: '', pros: [], cons: [] }],
      }),
      labels,
    )
    expect(added).not.toBe(before)
    expect(added.endsWith('3. gRPC')).toBe(true)
    const removed = optionsText(version({ options: version({}).options.slice(0, 1) }), labels)
    expect(removed).not.toContain('REST')
    const switched = optionsText(
      version({ decision: { optionNo: 2, optionName: 'REST', rationale: '' } }),
      labels,
    )
    expect(switched).toContain('2. REST (결정)')
    expect(switched).not.toContain('Kafka (결정)')
  })

  it('결정은 고른 대안과 이유, 결정이 없으면 빈 글', () => {
    expect(decisionText(version({}))).toBe('Kafka\n처리량')
    expect(decisionText(version({ decision: null }))).toBe('')
  })

  it('결과는 비어 있지 않은 갈래만 적는다', () => {
    expect(consequencesText(version({}), { positive: '좋은 점', negative: '나쁜 점', risks: '위험' })).toBe(
      '좋은 점\n- 독립 배포\n\n위험\n- 토픽 설계',
    )
  })
})
