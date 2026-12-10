import { RESPONSE_LIMITS } from '@tig/rules'
import { describe, expect, it } from 'vitest'
import { cleanResponseDraft, DRAFT_ROWS, isEmptyDraft, responseDraftSubmission } from './response-draft.js'

describe('AI 대응 전략 초안 정리 (069)', () => {
  it('편집 상한에 맞춰 자르고 빈 행을 버리며 행 수를 줄인다', () => {
    const raw = responseDraftSubmission.parse({
      goal: '가'.repeat(RESPONSE_LIMITS.goal + 50),
      strategies: [
        { title: '  단계 전환 ', detail: '나'.repeat(RESPONSE_LIMITS.detail + 10) },
        { title: '   ', detail: '버려짐' },
        ...Array.from({ length: 8 }, (_, i) => ({ title: `전략 ${i}`, detail: '' })),
      ],
      risks: [{ risk: '일정 부족' }],
    })
    const draft = cleanResponseDraft(raw)
    expect(draft.goal).toHaveLength(RESPONSE_LIMITS.goal)
    expect(draft.strategies[0]).toEqual({ title: '단계 전환', detail: '나'.repeat(RESPONSE_LIMITS.detail) })
    expect(draft.strategies.some((s) => s.title === '')).toBe(false)
    expect(draft.strategies).toHaveLength(DRAFT_ROWS)
    expect(draft.risks).toEqual([{ risk: '일정 부족', mitigation: '' }])
    expect(draft.tasks).toEqual([])
  })

  it('아무것도 없으면 빈 초안이다', () => {
    expect(isEmptyDraft(cleanResponseDraft(responseDraftSubmission.parse({})))).toBe(true)
    expect(isEmptyDraft(cleanResponseDraft(responseDraftSubmission.parse({ goal: '목표' })))).toBe(false)
  })
})
