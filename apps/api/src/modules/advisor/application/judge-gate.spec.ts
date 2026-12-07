import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import type { Settings } from '../infrastructure/ai-settings.store.js'
import type { Judge, JudgeInput, JudgeResult } from './judge.js'
import { JudgeGate } from './judge-gate.js'

const actor: Subject = { userId: 'u1', active: true, assignments: [] }

const baseSettings: Settings = {
  enabled: true,
  primaryProvider: 'anthropic',
  primaryModel: 'm',
  fallbackProvider: null,
  fallbackModel: null,
  dailyLimit: 20,
  chatDailyLimit: 50,
  layoutEnabled: true,
  judgeClaims: true,
  judgeScope: true,
  judgeAdrCheck: true,
  judgeCompliance: true,
  version: 0,
}

const ok: JudgeResult = {
  model: 'jev-1.14.0',
  answers: { q: { type: 'noul', noul: 0.9 } },
  inputTokens: 42,
  latencyMs: 120,
}

function setup(
  over: {
    settings?: Partial<Settings>
    available?: boolean
    blocked?: string[]
    result?: JudgeResult | null
  } = {},
) {
  const sent: JudgeInput[] = []
  const judge: Judge = {
    available: () => over.available ?? true,
    judge: (input) => {
      sent.push(input)
      return Promise.resolve(over.result === undefined ? ok : over.result)
    },
  }
  const settings = { read: () => Promise.resolve({ ...baseSettings, ...over.settings }) }
  const divisions = { codesOf: (ids: string[]) => Promise.resolve(ids.map((id) => id.toUpperCase())) }
  const judgments = { record: vi.fn(() => Promise.resolve()) }
  const transfer = {
    load: () =>
      Promise.resolve({
        blocked: (codes: readonly string[]) => codes.some((c) => (over.blocked ?? []).includes(c)),
      }),
  }
  const audit = { record: vi.fn(() => Promise.resolve()) }
  const gate = new JudgeGate(
    judge,
    settings as never,
    divisions as never,
    judgments as never,
    transfer as never,
    audit as never,
    { transaction: <T>(fn: () => Promise<T>) => fn() } as never,
  )
  return { gate, sent, judgments, audit }
}

const input = (state: unknown = { claim: '연락처 010-1234-5678 로 문의' }) => ({
  state,
  questions: { q: { type: 'noul' as const, instructions: 'hong@example.com 이 맞는가?' } },
  purpose: 'claim_support' as const,
  divisionIds: ['fin'],
  target: { type: 'ai_request', id: 'r1' },
})

describe('JudgeGate (011 FR-001~FR-004)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('통과하면 가린 상태·질문으로 판정하고 지표·감사를 남긴다', async () => {
    const { gate, sent, judgments, audit } = setup()
    const result = await gate.run(actor, 'claims', input())
    expect(result).toEqual(ok)
    expect(JSON.stringify(sent[0]?.state)).toContain('[가림:전화]')
    expect(JSON.stringify(sent[0]?.state)).not.toContain('010-1234-5678')
    expect(sent[0]?.questions['q']?.instructions).toContain('[가림:이메일]')
    expect(judgments.record).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'claims',
        ok: true,
        inputTokens: 42,
        latencyMs: 120,
        questions: 1,
        targetId: 'r1',
      }),
    )
    const event = audit.record.mock.calls[0] as unknown as [
      { action: string; after: Record<string, unknown> },
    ]
    expect(event[0].action).toBe('advisor.judged')
    expect(event[0].after['redactions']).toBe(2)
    expect(JSON.stringify(event[0])).not.toContain('문의')
  })

  it('키가 없으면 부르지 않는다', async () => {
    const { gate, sent } = setup({ available: false })
    expect(await gate.run(actor, 'claims', input())).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('AI가 꺼졌거나 기능 스위치가 꺼지면 부르지 않는다', async () => {
    for (const settings of [{ enabled: false }, { judgeScope: false }]) {
      const { gate, sent, judgments } = setup({ settings })
      expect(await gate.run(actor, 'scope', input())).toBeNull()
      expect(sent).toHaveLength(0)
      expect(judgments.record).not.toHaveBeenCalled()
    }
  })

  it('다른 기능 스위치는 영향을 주지 않는다', async () => {
    const { gate } = setup({ settings: { judgeScope: false } })
    expect(await gate.run(actor, 'claims', input())).toEqual(ok)
  })

  it('외부 전송이 막힌 부문이 하나라도 있으면 부르지 않는다(FR-002)', async () => {
    const { gate, sent } = setup({ blocked: ['FIN'] })
    expect(await gate.run(actor, 'adrCheck', input())).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('판정 실패는 null이고 실패로 센다(FR-003)', async () => {
    const { gate, judgments } = setup({ result: null })
    expect(await gate.run(actor, 'compliance', input())).toBeNull()
    expect(judgments.record).toHaveBeenCalledWith(
      expect.objectContaining({ feature: 'compliance', ok: false, model: null, inputTokens: 0 }),
    )
  })

  it('기록 저장이 실패해도 판정 결과는 돌려준다', async () => {
    const { gate, judgments } = setup()
    judgments.record.mockRejectedValueOnce(new Error('db'))
    expect(await gate.run(actor, 'claims', input())).toEqual(ok)
  })
})
