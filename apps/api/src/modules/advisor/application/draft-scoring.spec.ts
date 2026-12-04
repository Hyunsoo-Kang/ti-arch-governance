import { describe, expect, it, vi } from 'vitest'
import type { JudgeAnswer, JudgeResult } from './judge.js'
import { CONFLICT_QUESTION, DRAFT_RUBRIC, DraftScoring, draftBoard, draftQuestions } from './draft-scoring.js'

const score = (value: number, confidence = 0.9): JudgeAnswer => ({
  type: 'score',
  score: value,
  confidence,
  probabilities: {},
})

const allAt = (value: number, confidence = 0.9) =>
  Object.fromEntries(DRAFT_RUBRIC.map((r) => [r.key, score(value, confidence)]))

describe('ADR 점검 기준표 점수 (011 US3)', () => {
  it('점수를 단계 수 - 1로 나눠 0~1로 바꾸고 가장 가까운 단계의 서술을 붙인다', () => {
    const board = draftBoard({ ...allAt(3), options: score(1.4) })
    const options = board?.dimensions.find((d) => d.key === 'options')
    expect(options).toMatchObject({ level: 1, levels: 4, uncertain: false })
    expect(options?.score).toBeCloseTo(1.4 / 3)
    expect(options?.explanation).toBe(DRAFT_RUBRIC.find((r) => r.key === 'options')?.criteria[1])
    expect(board?.dimensions.find((d) => d.key === 'context')?.score).toBe(1)
  })

  it('전체 점수는 가중 평균(대안 비교·선택 근거 1.5배)', () => {
    // 대안·근거만 0점, 나머지 4개는 만점 → (4 × 1) / (4 + 1.5 + 1.5)
    const board = draftBoard({ ...allAt(3), options: score(0), rationale: score(0) })
    expect(board?.overall).toBeCloseTo(4 / 7)
  })

  it('빠진 답은 빼고 평균하며, 하나도 없으면 null', () => {
    expect(draftBoard({ context: score(3) })?.overall).toBe(1)
    expect(draftBoard({})).toBeNull()
    expect(draftBoard({ context: { type: 'noul', noul: 0.4 } })).toBeNull()
  })

  it('신뢰도가 낮으면 확인 필요, 기준선 충돌 확률은 noul 값', () => {
    const board = draftBoard({ ...allAt(2, 0.3), [CONFLICT_QUESTION]: { type: 'noul', noul: 0.82 } })
    expect(board?.dimensions.every((d) => d.uncertain)).toBe(true)
    expect(board?.conflict).toBe(0.82)
    expect(draftBoard(allAt(2))?.conflict).toBeNull()
  })

  it('기준선 근거가 있을 때만 충돌 질문을 더하고, 점수 질문은 3~5단계 서술', () => {
    expect(Object.keys(draftQuestions(false))).toEqual(DRAFT_RUBRIC.map((r) => r.key))
    expect(draftQuestions(true)[CONFLICT_QUESTION]?.type).toBe('noul')
    for (const q of Object.values(draftQuestions(false)))
      if (q.type === 'score') expect(q.criteria.length).toBeGreaterThanOrEqual(3)
  })
})

describe('DraftScoring', () => {
  const request = { requesterId: 'u1', targetVersionId: 'v1' }
  const content = {
    versionId: 'v1',
    code: 'ADR-0001',
    versionNo: 1,
    type: 'ADR',
    title: '배치 서버 OS',
    body: {
      scope: { kind: 'divisions', codes: ['FIN'] },
      context: '배경',
      drivers: ['비용'],
      options: [{ no: 1, name: 'Rocky', description: '', pros: [], cons: [] }],
      decision: { optionNo: 1, rationale: '싸다' },
      consequences: { positive: [], negative: [], risks: [] },
      technologyIds: [],
      systemIds: [],
      exception: null,
    },
    divisionIds: ['d-fin'],
  }
  function setup(result: JudgeResult | null, version = content) {
    const create = vi.fn<(args: { data: Record<string, unknown> }) => Promise<void>>()
    const run = vi.fn().mockResolvedValue(result)
    const db = {
      client: { aiRequest: { findUnique: vi.fn().mockResolvedValue(request) }, aiDraftScore: { create } },
    }
    const scoring = new DraftScoring(
      { run } as never,
      { grounds: vi.fn().mockResolvedValue([]) } as never,
      { load: vi.fn().mockResolvedValue({ userId: 'u1', active: true }) },
      db as never,
      { versionContent: vi.fn().mockResolvedValue(version) } as never,
    )
    return { scoring, run, create }
  }

  it('판정이 없으면(꺼짐·실패·통제) 아무것도 저장하지 않는다', async () => {
    const { scoring, create, run } = setup(null)
    expect(await scoring.score('r1')).toBe(false)
    expect(run).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1' }),
      'adrCheck',
      expect.objectContaining({ purpose: 'adr_check', divisionIds: ['d-fin'] }),
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('판정이 오면 항목 점수·가중 평균을 저장한다', async () => {
    const { scoring, create } = setup({
      model: 'jev-1.14.0',
      answers: allAt(3),
      inputTokens: 900,
      latencyMs: 420,
    })
    expect(await scoring.score('r1')).toBe(true)
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      data: { requestId: 'r1', model: 'jev-1.14.0', overall: 1, latencyMs: 420 },
    })
  })

  it('ADR이 아닌 대상은 판정하지 않는다', async () => {
    const { scoring, run } = setup(null, { ...content, type: 'REV', divisionIds: [] })
    expect(await scoring.score('r1')).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })
})
