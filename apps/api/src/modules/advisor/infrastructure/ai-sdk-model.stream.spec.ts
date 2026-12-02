import { simulateReadableStream } from 'ai'
import { MockLanguageModelV4 } from 'ai/test'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { AgentTool, ChatRunInput } from '../application/ports.js'
import { ModelFailure } from '../application/ports.js'
import { AiSdkModel } from './ai-sdk-model.js'

type Options = ConstructorParameters<typeof MockLanguageModelV4>[0]
type DoStream = NonNullable<Options extends { doStream?: infer S } ? S : never>

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}
const finish = (unified: 'stop' | 'tool-calls') => ({
  type: 'finish',
  finishReason: { unified, raw: undefined },
  usage,
})
const textChunks = (...parts: string[]) => [
  { type: 'stream-start', warnings: [] },
  { type: 'text-start', id: 't' },
  ...parts.map((delta) => ({ type: 'text-delta', id: 't', delta })),
  { type: 'text-end', id: 't' },
  finish('stop'),
]
const toolChunks = (toolName: string, input: unknown) => [
  { type: 'stream-start', warnings: [] },
  { type: 'tool-call', toolCallId: `c-${Math.random()}`, toolName, input: JSON.stringify(input) },
  finish('tool-calls'),
]
const streamOf = (chunks: unknown[], delayMs = 0) =>
  ({ stream: simulateReadableStream({ chunks, chunkDelayInMs: delayMs }) }) as unknown as Awaited<
    ReturnType<DoStream>
  >

function setup(steps: (() => Promise<Awaited<ReturnType<DoStream>>>)[], fallbackSteps = steps) {
  const executed: unknown[] = []
  const counter = { primary: 0, fallback: 0 }
  const mock = (list: typeof steps, key: 'primary' | 'fallback') =>
    new MockLanguageModelV4({
      doStream: (() => {
        const next = list[Math.min(counter[key], list.length - 1)]
        counter[key] += 1
        return next ? next() : Promise.reject(new Error('no step'))
      }) as unknown as DoStream,
    })
  const primary = mock(steps, 'primary')
  const fallback = mock(fallbackSteps, 'fallback')
  const search: AgentTool = {
    name: 'search',
    description: 's',
    input: z.object({ q: z.string() }),
    execute: (input) => {
      executed.push(input)
      return Promise.resolve({ items: ['ADR-0001@v1'] })
    },
  }
  const model = new AiSdkModel({ anthropic: 'k', google: 'g' }, (choice) =>
    choice.provider === 'anthropic' ? primary : fallback,
  )
  const controller = new AbortController()
  const input: ChatRunInput = {
    instructions: 'i',
    messages: [{ role: 'user', text: '<question>q</question>' }],
    tools: [search],
    maxToolCalls: 3,
    timeoutMs: 5_000,
    primary: { provider: 'anthropic', model: 'claude' },
    fallback: { provider: 'google', model: 'gemini' },
    signal: controller.signal,
  }
  const deltas: string[] = []
  return {
    model,
    input,
    executed,
    deltas,
    controller,
    counter,
    sink: { delta: (t: string) => deltas.push(t) },
  }
}

describe('AI SDK 어댑터 흘림 (008 research R6)', () => {
  it('도구를 부르고 글을 조각마다 흘린다', async () => {
    const s = setup([
      () => Promise.resolve(streamOf(toolChunks('search', { q: 'OS' }))),
      () => Promise.resolve(streamOf(textChunks('배치 서버는 ', 'RHEL을 쓴다 ⟦ADR-0001@v1⟧'))),
    ])
    const result = await s.model.stream(s.input, s.sink)
    expect(s.executed).toEqual([{ q: 'OS' }])
    expect(s.deltas).toEqual(['배치 서버는 ', 'RHEL을 쓴다 ⟦ADR-0001@v1⟧'])
    expect(result).toMatchObject({
      text: '배치 서버는 RHEL을 쓴다 ⟦ADR-0001@v1⟧',
      provider: 'anthropic',
      fallbackUsed: false,
      aborted: false,
    })
  })

  it('글이 나오기 전에 실패하면 대체 제공자로 처음부터 한다', async () => {
    const s = setup(
      [() => Promise.reject(new Error('503 overloaded'))],
      [() => Promise.resolve(streamOf(textChunks('대체 답')))],
    )
    const result = await s.model.stream(s.input, s.sink)
    expect(result).toMatchObject({ text: '대체 답', provider: 'google', fallbackUsed: true })
  })

  it('글이 나온 뒤 실패하면 다시 하지 않고 실패로 끝낸다', async () => {
    const s = setup([
      () =>
        Promise.resolve(
          streamOf([
            { type: 'stream-start', warnings: [] },
            { type: 'text-start', id: 't' },
            { type: 'text-delta', id: 't', delta: '반쪽' },
            { type: 'error', error: new Error('connection reset') },
          ]),
        ),
    ])
    await expect(s.model.stream(s.input, s.sink)).rejects.toBeInstanceOf(ModelFailure)
    expect(s.deltas).toEqual(['반쪽'])
    expect(s.counter.fallback).toBe(0)
  })

  it('멈춤 신호가 오면 그때까지의 글로 끝난다', async () => {
    const s = setup([() => Promise.resolve(streamOf(textChunks('하나 ', '둘 ', '셋 ', '넷'), 40))])
    const sink = {
      delta: (t: string) => {
        s.deltas.push(t)
        if (s.deltas.length === 2) s.controller.abort()
      },
    }
    const result = await s.model.stream(s.input, sink)
    expect(result.aborted).toBe(true)
    expect(result.text).toBe('하나 둘 ')
  })
})
