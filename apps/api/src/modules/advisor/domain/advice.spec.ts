import { describe, expect, it } from 'vitest'
import { adviceSubmission, citationStats, noVerifiedGrounds, skeletonOf } from './advice.js'

const claim = {
  statement: 's',
  rationale: 'r',
  confidence: 'high' as const,
  citations: ['ADR-0001@v1', 'ADR-0001@v1 '],
}
const submission = {
  summary: '요약',
  principles: [claim],
  technologies: [{ ...claim, stance: 'avoid' as const, technology: 'CentOS' }],
  decisions: [],
  similar: [],
  risks: [{ ...claim, citations: [] }],
}

describe('권고 결과 advice@1 (data-model AiAdvice.body)', () => {
  it('제출 스키마는 구역·길이·개수를 검사한다', () => {
    expect(adviceSubmission.safeParse(submission).success).toBe(true)
    expect(adviceSubmission.safeParse({ ...submission, summary: '' }).success).toBe(false)
    expect(adviceSubmission.safeParse({ ...submission, risks: Array(11).fill(claim) }).success).toBe(false)
    expect(
      adviceSubmission.safeParse({
        ...submission,
        technologies: [{ ...claim, stance: 'maybe', technology: 'x' }],
      }).success,
    ).toBe(false)
  })

  it('뼈대는 구역별 키를 매기고 중복 인용을 합친다', () => {
    const advice = skeletonOf(adviceSubmission.parse(submission))
    expect(advice.sections.principles[0]?.key).toBe('P-1')
    expect(advice.sections.technologies[0]).toMatchObject({
      key: 'T-1',
      stance: 'avoid',
      technology: { name: 'CentOS' },
    })
    expect(advice.sections.principles[0]?.citations).toHaveLength(1)
    expect(advice.sections.risks[0]?.key).toBe('R-1')
  })

  it('확인률·근거 없음', () => {
    const advice = skeletonOf(adviceSubmission.parse(submission))
    expect(citationStats(advice)).toEqual({ total: 2, verified: 0, removed: 2 })
    expect(noVerifiedGrounds(advice)).toBe(true)
    const [first] = advice.sections.principles
    const [citation] = first?.citations ?? []
    if (!first || !citation) throw new Error('뼈대 없음')
    citation.verdict = 'superseded'
    first.grounded = true
    expect(citationStats(advice)).toEqual({ total: 2, verified: 1, removed: 1 })
    expect(noVerifiedGrounds(advice)).toBe(false)
  })
})
