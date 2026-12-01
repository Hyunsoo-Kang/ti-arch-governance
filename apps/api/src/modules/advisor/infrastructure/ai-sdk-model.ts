import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import {
  APICallError,
  generateText,
  hasToolCall,
  isStepCount,
  type LanguageModel,
  type ModelMessage,
  type StepResult,
  tool,
  type ToolSet,
} from 'ai'
import type {
  AdvisorModel,
  AgentPart,
  AgentRunInput,
  AgentRunResult,
  ModelChoice,
} from '../application/ports.js'
import { ModelFailure } from '../application/ports.js'

const NUDGE =
  '조사는 여기까지다. 지금까지 도구로 확인한 근거만으로 제출 도구를 한 번 불러 결과를 내라. 일반 텍스트로 답하지 마라.'

export interface ProviderKeys {
  anthropic?: string | undefined
  google?: string | undefined
}

/** 언어 모델을 만드는 함수(테스트에서 가짜 모델로 바꾼다) */
export type ModelFactory = (choice: ModelChoice) => LanguageModel

export function providerFactory(keys: ProviderKeys): ModelFactory {
  const anthropic = keys.anthropic ? createAnthropic({ apiKey: keys.anthropic }) : null
  const google = keys.google ? createGoogleGenerativeAI({ apiKey: keys.google }) : null
  return (choice) => {
    const provider = choice.provider === 'anthropic' ? anthropic : google
    if (!provider) throw new ModelFailure('provider_error', `${choice.provider} 키가 없음`)
    return provider(choice.model)
  }
}

function toContent(parts: readonly AgentPart[]) {
  return parts.map((p) =>
    p.type === 'text'
      ? { type: 'text' as const, text: p.text }
      : { type: 'file' as const, mediaType: p.mediaType, data: p.data, filename: p.filename },
  )
}

function submittedIn(steps: readonly StepResult<ToolSet>[], submit: string): unknown {
  for (const step of [...steps].reverse()) {
    const call = step.toolCalls.find((c) => c.toolName === submit)
    if (call) return call.input
  }
  return null
}

function failureOf(error: unknown): ModelFailure {
  if (error instanceof ModelFailure) return error
  const name = error instanceof Error ? error.name : ''
  if (name === 'AbortError' || name === 'TimeoutError' || /timeout|aborted/i.test(String(error)))
    return new ModelFailure('timeout', '응답 시간 초과')
  if (APICallError.isInstance(error))
    return new ModelFailure('provider_error', `제공자 오류 ${error.statusCode ?? ''}`)
  return new ModelFailure('provider_error', error instanceof Error ? error.message : String(error))
}

/**
 * Vercel AI SDK 어댑터(research R1·R2, ADR-0023). 도구 루프 → 한도에 닿으면 제출 도구만 허용 → 그래도 제출하지 않으면
 * 한 번 되돌려 보낸다. 기본 제공자가 실패하면 대체 제공자로 처음부터 한 번 다시 한다.
 */
export class AiSdkModel implements AdvisorModel {
  constructor(
    private readonly keys: ProviderKeys,
    private readonly factory: ModelFactory = providerFactory(keys),
  ) {}

  configured(provider: ModelChoice['provider']): boolean {
    return Boolean(provider === 'anthropic' ? this.keys.anthropic : this.keys.google)
  }

  async run(input: AgentRunInput): Promise<AgentRunResult> {
    try {
      return await this.once(input, input.primary)
    } catch (error) {
      if (!input.fallback) throw failureOf(error)
      try {
        return { ...(await this.once(input, input.fallback)), fallbackUsed: true }
      } catch (second) {
        const failure = failureOf(second)
        throw new ModelFailure(failure.kind, failure.message, true)
      }
    }
  }

  private async once(input: AgentRunInput, choice: ModelChoice): Promise<AgentRunResult> {
    const model = this.factory(choice)
    const submit = input.submitTool
    const tools: ToolSet = Object.fromEntries(
      input.tools.map((t) => [
        t.name,
        t.name === submit
          ? tool({ description: t.description, inputSchema: t.input })
          : tool({
              description: t.description,
              inputSchema: t.input,
              execute: (value: unknown) => t.execute(value),
            }),
      ]),
    )
    const deadline = AbortSignal.timeout(input.timeoutMs)
    const messages: ModelMessage[] = [{ role: 'user', content: toContent(input.parts) }]
    let forced = false
    const first = await generateText({
      model,
      instructions: input.instructions,
      messages,
      tools,
      maxRetries: 1,
      abortSignal: deadline,
      stopWhen: [hasToolCall(submit), isStepCount(input.maxToolCalls + 1)],
      prepareStep: ({ stepNumber }) => {
        if (stepNumber < input.maxToolCalls) return {}
        forced = true
        return { activeTools: [submit], toolChoice: { type: 'tool' as const, toolName: submit } }
      },
    })
    const found = submittedIn(first.steps, submit)
    if (found !== null)
      return {
        submitted: found,
        provider: choice.provider,
        model: choice.model,
        fallbackUsed: false,
        limitReached: forced,
      }
    // 제출 없이 끝났다: 지금까지의 대화에 한 번 되돌려 보낸다(research R2). 도구 강제에도 글로 답하면 SDK가 던진다
    const retry = await generateText({
      model,
      instructions: input.instructions,
      messages: [...messages, ...first.responseMessages, { role: 'user', content: NUDGE }],
      tools,
      activeTools: [submit],
      toolChoice: { type: 'tool', toolName: submit },
      maxRetries: 1,
      abortSignal: deadline,
      stopWhen: isStepCount(1),
    }).catch((error: unknown) => {
      const failure = failureOf(error)
      throw failure.kind === 'timeout'
        ? failure
        : new ModelFailure('invalid_output', '제출 도구를 부르지 않음')
    })
    const late = submittedIn(retry.steps, submit)
    if (late === null) throw new ModelFailure('invalid_output', '제출 도구를 부르지 않음')
    return {
      submitted: late,
      provider: choice.provider,
      model: choice.model,
      fallbackUsed: false,
      limitReached: forced,
    }
  }
}
