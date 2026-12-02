import { describe, expect, it } from 'vitest'
import { chatHistory, type PastTurn } from './chat-history.js'

const turn = (n: number, citations: string[] = []): PastTurn => ({
  question: `질문 ${n}`,
  answer: `답 ${n}`,
  citations,
})

describe('이어 묻기 입력 (research R5)', () => {
  it('문답이 6개 이하면 요약 없이 모두 보낸다', () => {
    const history = chatHistory([1, 2, 3, 4, 5, 6].map((n) => turn(n)))
    expect(history.digest).toBeNull()
    expect(history.recent).toHaveLength(6)
  })

  it('7개부터 앞선 질문과 인용을 요약하고 최근 6개만 보낸다', () => {
    const turns = [
      turn(1, ['ADR-0004@v2', 'BSL-TA-0003@v2 #7']),
      turn(2, ['ADR-0004@v2']),
      ...[3, 4, 5, 6, 7, 8].map((n) => turn(n)),
    ]
    const history = chatHistory(turns)
    expect(history.recent.map((t) => t.question)).toEqual([
      '질문 3',
      '질문 4',
      '질문 5',
      '질문 6',
      '질문 7',
      '질문 8',
    ])
    expect(history.digest).toBe(
      [
        '이전 질문:',
        '1. 질문 1',
        '2. 질문 2',
        '이전 답에서 인용한 근거:',
        'ADR-0004@v2, BSL-TA-0003@v2 #7',
      ].join('\n'),
    )
  })

  it('긴 질문은 120자로 자르고 결과는 결정적이다', () => {
    const long = { question: `가${' 나'.repeat(200)}`, answer: '', citations: [] }
    const turns = [long, ...[1, 2, 3, 4, 5, 6].map((n) => turn(n))]
    const a = chatHistory(turns)
    expect(a.digest?.split('\n')[1]).toHaveLength('1. '.length + 121)
    expect(chatHistory(turns)).toEqual(a)
  })
})
