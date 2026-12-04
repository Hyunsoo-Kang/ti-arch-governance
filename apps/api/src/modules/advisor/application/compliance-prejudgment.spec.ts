import { describe, expect, it, vi } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { JudgeResult } from './judge.js'
import {
  CompliancePrejudgment,
  ITEMS_PER_REQUEST,
  itemQuestions,
  suggestionsOf,
  VERDICT_CRITERIA,
} from './compliance-prejudgment.js'

type Item = Parameters<typeof itemQuestions>[0]

const item = (key: string, answer: 'met' | 'unmet' | 'na' | null, note = ''): Item =>
  ({
    key,
    kind: key.startsWith('B-') ? 'baseline' : 'template',
    question: `${key} 질문`,
    guide: null,
    evidenceRequired: false,
    grounds: [],
    technology: null,
    level: null,
    versionLabel: null,
    adrCandidate: null,
    self: { answer, note, links: [], citations: [] },
  }) as unknown as Item

const choice = (value: string, confidence = 0.8) => ({
  type: 'choice' as const,
  choice: value,
  confidence,
  probabilities: { [value]: confidence },
})

describe('컴플라이언스 사전 판정 질문·답 (011 US4)', () => {
  it('항목마다 판정 보기 네 가지 choice, 증빙이 있으면 뒷받침 noul을 더한다', () => {
    const plain = itemQuestions(item('K-1', 'met'))
    expect(Object.keys(plain)).toEqual(['verdict_K_1'])
    expect(plain['verdict_K_1']).toMatchObject({ type: 'choice', criteria: VERDICT_CRITERIA })
    expect(Object.keys(itemQuestions(item('B-2', 'unmet', '교체 예정')))).toEqual([
      'verdict_B_2',
      'evidence_B_2',
    ])
  })

  it('보기에 없는 답은 버리고 증빙 확률을 붙인다', () => {
    const items = [item('K-1', 'met', '링크'), item('K-2', 'unmet')]
    const got = suggestionsOf(items, {
      verdict_K_1: choice('noncompliant', 0.82),
      evidence_K_1: { type: 'noul', noul: 0.2 },
      verdict_K_2: choice('maybe'),
    })
    expect(got).toEqual([
      {
        itemKey: 'K-1',
        choice: 'noncompliant',
        confidence: 0.82,
        probabilities: { noncompliant: 0.82 },
        evidenceSupport: 0.2,
      },
    ])
  })
})

describe('CompliancePrejudgment', () => {
  function setup(opts: {
    kind?: 'detail' | 'progress'
    judgment?: boolean
    items?: Item[]
    result?: (keys: string[]) => JudgeResult | null
  }) {
    const items = opts.items ?? [item('K-1', 'met'), item('K-2', 'unmet', '아직'), item('K-3', null)]
    const views = {
      detail: vi.fn().mockResolvedValue({
        kind: opts.kind ?? 'detail',
        system: { name: '여신', division: 'FIN' },
      }),
      versionView: vi.fn().mockResolvedValue({
        title: '평가',
        items,
        editable: { judgment: opts.judgment ?? true },
      }),
    }
    const run = vi.fn((_actor: unknown, _feature: string, input: { questions: Record<string, unknown> }) =>
      Promise.resolve(
        opts.result
          ? opts.result(Object.keys(input.questions))
          : {
              model: 'jev-1.14.0',
              inputTokens: 1,
              latencyMs: 300,
              answers: Object.fromEntries(
                Object.keys(input.questions).map((k) => [
                  k,
                  k.startsWith('verdict') ? choice('compliant', 0.9) : { type: 'noul', noul: 0.7 },
                ]),
              ),
            },
      ),
    )
    const createMany = vi.fn<(args: { data: unknown[] }) => Promise<void>>()
    const db = {
      client: {
        aiComplianceSuggestion: { createMany },
      },
    }
    const reader = { versionId: vi.fn().mockResolvedValue('ver-1') }
    const divisions = { idOf: vi.fn().mockResolvedValue('d-fin') }
    const service = new CompliancePrejudgment(
      views as never,
      { run } as never,
      db as never,
      reader as never,
      divisions as never,
    )
    return { service, run, createMany }
  }
  const actor = { userId: 'u1', active: true } as never

  it('결과만 보는 사람(영업)은 404, 판정할 수 없으면 403', async () => {
    await expect(setup({ kind: 'progress' }).service.run(actor, 'CMP-0001', 1)).rejects.toMatchObject({
      code: 'not-found',
    })
    await expect(setup({ judgment: false }).service.run(actor, 'CMP-0001', 1)).rejects.toMatchObject({
      code: 'forbidden',
    })
  })

  it('답한 항목만 묻고, 부문 id로 게이트를 부르고, 제안을 저장한다(판정은 그대로)', async () => {
    const { service, run, createMany } = setup({})
    const view = await service.run(actor, 'CMP-0001', 1)
    expect(view.suggestions.map((s) => s.itemKey)).toEqual(['K-1', 'K-2'])
    expect(view.suggestions[1]).toMatchObject({ choice: 'compliant', evidenceSupport: 0.7 })
    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0]?.[1]).toBe('compliance')
    expect(run.mock.calls[0]?.[2]).toMatchObject({ divisionIds: ['d-fin'], purpose: 'compliance' })
    expect(createMany.mock.calls[0]?.[0].data).toHaveLength(2)
  })

  it('판정이 없으면(꺼짐·실패) 503으로 알리고 저장하지 않는다', async () => {
    const { service, createMany } = setup({ result: () => null })
    const error = await service.run(actor, 'CMP-0001', 1).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DomainError)
    expect(error).toMatchObject({ code: 'ai-unavailable' })
    expect(createMany).not.toHaveBeenCalled()
  })

  it('항목이 많으면 나눠 묻는다', async () => {
    const many = Array.from({ length: ITEMS_PER_REQUEST + 3 }, (_, i) => item(`K-${i + 1}`, 'met'))
    const { service, run } = setup({ items: many })
    const view = await service.run(actor, 'CMP-0001', 1)
    expect(run).toHaveBeenCalledTimes(2)
    expect(view.suggestions).toHaveLength(many.length)
  })
})
