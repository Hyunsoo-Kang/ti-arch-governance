import { Injectable } from '@nestjs/common'
import type {
  AdvisorModel,
  AgentRunInput,
  AgentRunResult,
  AgentTool,
  ChatRunInput,
  ChatRunResult,
  ChatSink,
  ModelChoice,
} from '../application/ports.js'
import { ModelFailure } from '../application/ports.js'
import { CHAT_SCENARIOS, type ChatScript, type ChatScriptContext } from './scripted-chat.js'
import { SCENARIOS } from './scripted-scenarios.js'

export interface ScriptContext {
  input: AgentRunInput
  /** 지금까지 도구가 돌려준 값(호출 순서) */
  results: { tool: string; output: unknown }[]
  text: string
}

export interface ScriptStep {
  tool: string
  /** 값 그대로, 또는 지금까지의 도구 결과로 만드는 함수 */
  input: unknown
}

/** 각본 한 편. 단계(도구 호출 순서)와 실패 흉내 */
export interface Script {
  steps: ScriptStep[]
  /** 기본 제공자에서 이 실패를 낸다(대체 제공자가 있으면 그쪽으로 각본을 다시 돈다) */
  primaryFailure?: 'timeout' | 'provider_error'
  /** 제출 도구를 끝내 부르지 않는다 */
  noSubmit?: boolean
}

const MARKER = /#scenario:([a-z0-9-]+)/

/**
 * 각본 모델(research R14): 정해진 도구 호출을 차례로 실행하고 제출한다. 테스트·E2E 전용(production 금지, config).
 * 각본은 next()로 넣은 것이 먼저, 없으면 요구사항 안의 `#scenario:이름`, 그것도 없으면 기본 각본.
 */
@Injectable()
export class ScriptedModel implements AdvisorModel {
  private readonly queue: (Script | ((input: AgentRunInput) => Script))[] = []
  /** 마지막 실행이 받은 입력(테스트에서 보낸 파트·도구를 확인) */
  readonly calls: AgentRunInput[] = []
  private readonly chatQueue: (ChatScript | ((input: ChatRunInput) => ChatScript))[] = []
  /** 채팅 질문마다 받은 입력(테스트에서 맥락·이어 묻기 확인) */
  readonly chatCalls: ChatRunInput[] = []

  nextChat(script: ChatScript | ((input: ChatRunInput) => ChatScript)): void {
    this.chatQueue.push(script)
  }

  async stream(input: ChatRunInput, sink: ChatSink): Promise<ChatRunResult> {
    this.chatCalls.push(input)
    const question = input.messages.at(-1)?.text ?? ''
    const picked =
      this.chatQueue.shift() ?? CHAT_SCENARIOS[MARKER.exec(question)?.[1] ?? ''] ?? CHAT_SCENARIOS['default']
    if (!picked) throw new ModelFailure('provider_error', '각본 없음')
    const script = typeof picked === 'function' ? picked(input) : picked
    if (script.primaryFailure) {
      if (!input.fallback) throw new ModelFailure(script.primaryFailure, '각본: 기본 제공자 실패')
      const result = await this.playChat(
        { ...script, primaryFailure: undefined },
        input,
        sink,
        input.fallback,
      )
      return { ...result, fallbackUsed: true }
    }
    return this.playChat(script, input, sink, input.primary)
  }

  private async playChat(
    script: ChatScript,
    input: ChatRunInput,
    sink: ChatSink,
    choice: ModelChoice,
  ): Promise<ChatRunResult> {
    const tools = new Map<string, AgentTool>(input.tools.map((t) => [t.name, t]))
    const ctx: ChatScriptContext = { input, question: input.messages.at(-1)?.text ?? '', results: [] }
    let calls = 0
    for (const step of script.steps) {
      if (input.signal.aborted) break
      if (calls >= input.maxToolCalls) break
      const tool = tools.get(step.tool)
      if (!tool) throw new ModelFailure('invalid_output', `각본의 도구가 채팅에 없음: ${step.tool}`)
      calls++
      const raw =
        typeof step.input === 'function' ? (step.input as (c: ChatScriptContext) => unknown)(ctx) : step.input
      const parsed = tool.input.safeParse(raw)
      const output = parsed.success
        ? await tool.execute(parsed.data).catch((e: unknown) => ({ error: String(e) }))
        : { error: 'invalid input' }
      ctx.results.push({ tool: step.tool, output })
    }
    const answer = typeof script.answer === 'function' ? script.answer(ctx) : script.answer
    const size = script.chunk ?? 40
    let text = ''
    for (let i = 0; i < answer.length; i += size) {
      if (input.signal.aborted) break
      if (script.failAfterText && text.length > 0)
        throw new ModelFailure('provider_error', '각본: 글 뒤 실패')
      const piece = answer.slice(i, i + size)
      text += piece
      sink.delta(piece)
      if (script.delayMs) await new Promise((r) => setTimeout(r, script.delayMs))
    }
    return {
      text,
      provider: choice.provider,
      model: choice.model,
      fallbackUsed: false,
      limitReached: calls >= input.maxToolCalls,
      aborted: input.signal.aborted,
    }
  }

  next(script: Script | ((input: AgentRunInput) => Script)): void {
    this.queue.push(script)
  }

  configured(_provider: ModelChoice['provider']): boolean {
    return true
  }

  async run(input: AgentRunInput): Promise<AgentRunResult> {
    this.calls.push(input)
    const text = input.parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
    const picked = this.queue.shift() ?? SCENARIOS[MARKER.exec(text)?.[1] ?? ''] ?? SCENARIOS['default']
    if (!picked) throw new ModelFailure('provider_error', '각본 없음')
    const script = typeof picked === 'function' ? picked(input) : picked
    if (script.primaryFailure) {
      if (!input.fallback) throw new ModelFailure(script.primaryFailure, '각본: 기본 제공자 실패')
      return {
        ...(await this.play({ ...script, primaryFailure: undefined }, input, text, input.fallback)),
        fallbackUsed: true,
      }
    }
    return this.play(script, input, text, input.primary)
  }

  private async play(
    script: Script,
    input: AgentRunInput,
    text: string,
    choice: ModelChoice,
  ): Promise<AgentRunResult> {
    const tools = new Map<string, AgentTool>(input.tools.map((t) => [t.name, t]))
    const ctx: ScriptContext = { input, results: [], text }
    let calls = 0
    for (const step of script.steps) {
      const tool = tools.get(step.tool)
      if (!tool) throw new ModelFailure('invalid_output', `각본의 도구가 이 단계에 없음: ${step.tool}`)
      const raw =
        typeof step.input === 'function' ? (step.input as (c: ScriptContext) => unknown)(ctx) : step.input
      if (step.tool === input.submitTool) {
        if (script.noSubmit) break
        return {
          submitted: raw,
          provider: choice.provider,
          model: choice.model,
          fallbackUsed: false,
          limitReached: calls >= input.maxToolCalls,
        }
      }
      if (calls >= input.maxToolCalls) continue
      calls++
      const parsed = tool.input.safeParse(raw)
      const output = parsed.success
        ? await tool.execute(parsed.data).catch((e: unknown) => ({ error: String(e) }))
        : { error: 'invalid input' }
      ctx.results.push({ tool: step.tool, output })
    }
    return {
      submitted: null,
      provider: choice.provider,
      model: choice.model,
      fallbackUsed: false,
      limitReached: calls >= input.maxToolCalls,
    }
  }
}
