import { MockLanguageModelV4 } from 'ai/test'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { AgentRunInput, AgentTool } from '../application/ports.js'
import { AiSdkModel } from './ai-sdk-model.js'

type Generate = ConstructorParameters<typeof MockLanguageModelV4>[0] extends infer O
  ? O extends { doGenerate?: infer G }
    ? G
    : never
  : never

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}
const call = (toolName: string, input: unknown) => ({
  content: [
    { type: 'tool-call' as const, toolCallId: `c-${Math.random()}`, toolName, input: JSON.stringify(input) },
  ],
  finishReason: { unified: 'tool-calls' as const, raw: undefined },
  usage,
  warnings: [],
})
const text = (value: string) => ({
  content: [{ type: 'text' as const, text: value }],
  finishReason: { unified: 'stop' as const, raw: undefined },
  usage,
  warnings: [],
})

function setup(responses: ((options: { toolChoice?: unknown }) => unknown)[], fail = false) {
  let n = 0
  const executed: unknown[] = []
  const primary = new MockLanguageModelV4({
    doGenerate: ((options: { toolChoice?: unknown }) => {
      if (fail) return Promise.reject(new Error('503 overloaded'))
      const next = responses[Math.min(n, responses.length - 1)]
      n += 1
      return Promise.resolve(next?.(options))
    }) as unknown as Generate,
  })
  const fallback = new MockLanguageModelV4({
    doGenerate: (() => Promise.resolve(call('submit', { answer: 'fallback' }))) as unknown as Generate,
  })
  const search: AgentTool = {
    name: 'search',
    description: 's',
    input: z.object({ q: z.string() }),
    execute: (input) => {
      executed.push(input)
      return Promise.resolve({ items: ['ADR-0001@v1'] })
    },
  }
  const submit: AgentTool = {
    name: 'submit',
    description: 'x',
    input: z.object({ answer: z.string() }),
    execute: () => Promise.resolve({ ok: true }),
  }
  const model = new AiSdkModel({ anthropic: 'k', google: 'g' }, (choice) =>
    choice.provider === 'anthropic' ? primary : fallback,
  )
  const input: AgentRunInput = {
    instructions: 'i',
    parts: [{ type: 'text', text: 'req' }],
    tools: [search, submit],
    submitTool: 'submit',
    maxToolCalls: 2,
    timeoutMs: 5_000,
    primary: { provider: 'anthropic', model: 'claude-sonnet-5-5' },
    fallback: { provider: 'google', model: 'gemini' },
  }
  return { model, input, executed, calls: () => n }
}

describe('AI SDK 어댑터 (007 R1·R2)', () => {
  it('도구를 부르고 제출 도구 입력을 돌려준다', async () => {
    const s = setup([() => call('search', { q: 'os' }), () => call('submit', { answer: 'ok' })])
    const result = await s.model.run(s.input)
    expect(result).toMatchObject({
      submitted: { answer: 'ok' },
      provider: 'anthropic',
      fallbackUsed: false,
      limitReached: false,
    })
    expect(s.executed).toEqual([{ q: 'os' }])
  })

  it('한도에 닿으면 제출 도구만 허용해 끝낸다', async () => {
    const s = setup([
      (o) =>
        o.toolChoice && (o.toolChoice as { type: string }).type === 'tool'
          ? call('submit', { answer: 'forced' })
          : call('search', { q: 'x' }),
    ])
    const result = await s.model.run(s.input)
    expect(result).toMatchObject({ submitted: { answer: 'forced' }, limitReached: true })
    expect(s.executed).toHaveLength(2)
  })

  it('글로만 답하면 한 번 되돌려 보내 제출받는다', async () => {
    const s = setup([() => text('그냥 답'), () => call('submit', { answer: 'late' })])
    expect((await s.model.run(s.input)).submitted).toEqual({ answer: 'late' })
  })

  it('되돌려 보내도 제출하지 않으면 invalid_output(대체 제공자 없을 때)', async () => {
    const s = setup([() => text('계속 글')])
    await expect(s.model.run({ ...s.input, fallback: null })).rejects.toMatchObject({
      kind: 'invalid_output',
    })
  })

  it('기본 제공자가 실패하면 대체 제공자로 한 번 다시 한다', async () => {
    const s = setup([], true)
    const result = await s.model.run(s.input)
    expect(result).toMatchObject({
      submitted: { answer: 'fallback' },
      provider: 'google',
      fallbackUsed: true,
    })
    await expect(s.model.run({ ...s.input, fallback: null })).rejects.toMatchObject({
      kind: 'provider_error',
    })
  })

  it('키가 있는 제공자만 설정된 것으로 본다', () => {
    const model = new AiSdkModel({ anthropic: 'k' })
    expect(model.configured('anthropic')).toBe(true)
    expect(model.configured('google')).toBe(false)
  })
})
