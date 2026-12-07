import { describe, expect, it } from 'vitest'
import { adviceSubmission } from './advice.js'
import { parseLenient } from './lenient-parse.js'

const claim = (statement: string, extra: Record<string, unknown> = {}) => ({
  statement,
  rationale: '이유',
  confidence: 'medium',
  citations: [],
  ...extra,
})

describe('parseLenient (모델 제출을 살려 읽기)', () => {
  it('넘친 글자는 자르고 넘친 목록은 앞에서부터 남긴다', () => {
    const out = parseLenient(adviceSubmission, {
      summary: '가'.repeat(700),
      questions: Array.from({ length: 13 }, (_, i) => claim(`Q${i}`, { concern: '관'.repeat(50) })),
    })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.data.summary).toHaveLength(600)
    expect(out.data.questions).toHaveLength(10)
    expect(out.data.questions?.[0]?.concern).toHaveLength(40)
    expect(out.repairs.map((r) => r.fix)).toEqual(expect.arrayContaining(['clipped', 'trimmed_list']))
  })

  it('깨진 항목은 그 항목만 빼고, 나머지는 그대로', () => {
    const out = parseLenient(adviceSubmission, {
      summary: '요약',
      directions: [claim('A', { pros: [], cons: [] }), claim('', { pros: [], cons: [] }), { statement: 'C' }],
      risks: [claim('R-1', { confidence: '아주 높음' }), claim('R-2')],
    })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.data.directions?.map((d) => d.statement)).toEqual(['A'])
    expect(out.data.risks?.map((r) => r.statement)).toEqual(['R-2'])
  })

  it('목록을 JSON 글자로 보내면 풀어 읽는다', () => {
    const out = parseLenient(adviceSubmission, { summary: '요약', gaps: JSON.stringify([claim('G')]) })
    expect(out.ok && out.data.gaps?.[0]?.statement).toBe('G')
  })

  it('필수 요약이 없으면 고치지 않고 실패 — 어디가 깨졌는지만 돌려준다', () => {
    const out = parseLenient(adviceSubmission, { questions: [claim('Q')] })
    expect(out).toMatchObject({ ok: false, issues: [{ path: 'summary', code: 'invalid_type' }] })
  })

  it('원본은 건드리지 않는다', () => {
    const raw = { summary: '가'.repeat(700) }
    parseLenient(adviceSubmission, raw)
    expect(raw.summary).toHaveLength(700)
  })
})
