import { RESPONSE_LIMITS } from '@tig/rules'
import { describe, expect, it } from 'vitest'
import { insertSuggestion, pickAll, pickedCount, type ResponseSuggestion } from './response-ai-model'

const suggestion: ResponseSuggestion = {
  goal: 'AI 목표',
  strategies: [
    { title: 'A', detail: 'a' },
    { title: 'B', detail: 'b' },
  ],
  tasks: [{ title: 'T', detail: '' }],
  risks: [{ risk: 'R', mitigation: 'm' }],
}

describe('AI 대응 전략 초안 넣기 (069)', () => {
  it('전체 넣기: 목표를 바꾸고 빈 행을 버린 뒤 뒤에 붙인다', () => {
    const current = {
      goal: '사람 목표',
      strategies: [{ title: '기존', detail: '' }],
      tasks: [{ title: '', detail: '' }],
      risks: [],
    }
    const { response, skipped } = insertSuggestion(current, suggestion, pickAll(suggestion))
    expect(response.goal).toBe('AI 목표')
    expect(response.strategies.map((s) => s.title)).toEqual(['기존', 'A', 'B'])
    expect(response.tasks).toEqual([{ title: 'T', detail: '' }])
    expect(response.risks).toHaveLength(1)
    expect(skipped).toBe(0)
    expect(pickedCount(pickAll(suggestion))).toBe(5)
  })

  it('골라 넣기: 고른 것만 넣고 목표를 안 고르면 그대로 둔다', () => {
    const current = { goal: '사람 목표', strategies: [], tasks: [], risks: [] }
    const { response } = insertSuggestion(current, suggestion, {
      goal: false,
      strategies: [1],
      tasks: [],
      risks: [],
    })
    expect(response).toEqual({
      goal: '사람 목표',
      strategies: [{ title: 'B', detail: 'b' }],
      tasks: [],
      risks: [],
    })
  })

  it('상한을 넘는 행은 넣지 않고 수를 센다', () => {
    const full = Array.from({ length: RESPONSE_LIMITS.rows - 1 }, (_, i) => ({ title: `S${i}`, detail: '' }))
    const { response, skipped } = insertSuggestion(
      { goal: '', strategies: full, tasks: [], risks: [] },
      suggestion,
      pickAll(suggestion),
    )
    expect(response.strategies).toHaveLength(RESPONSE_LIMITS.rows)
    expect(skipped).toBe(1)
  })
})
