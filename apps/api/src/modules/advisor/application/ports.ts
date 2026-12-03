import type { z } from 'zod'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { Provider } from '../domain/provider.js'
import type { RequestFailure } from '../domain/request.js'

/** 에이전트가 부르는 도구(contracts/agent-tools.md). 실행은 요청자 권한으로, 결과는 JSON으로 바꿀 수 있는 값 */
export interface AgentTool<I = unknown> {
  name: string
  description: string
  input: z.ZodType<I>
  execute: (input: I) => Promise<unknown>
}

export type AgentPart =
  { type: 'text'; text: string } | { type: 'file'; mediaType: string; data: Uint8Array; filename: string }

export interface ModelChoice {
  provider: Provider
  model: string
}

export interface AgentRunInput {
  instructions: string
  parts: AgentPart[]
  tools: AgentTool[]
  /** 이 도구를 부르면 끝난다. 입력이 곧 결과(research R2) */
  submitTool: string
  maxToolCalls: number
  timeoutMs: number
  primary: ModelChoice
  fallback: ModelChoice | null
}

export interface AgentRunResult {
  /** 제출 도구 입력(스키마 검증 전 원본). 끝내 제출하지 않았으면 null */
  submitted: unknown
  provider: string
  model: string
  fallbackUsed: boolean
  limitReached: boolean
}

export type ModelFailureKind = RequestFailure

export class ModelFailure extends Error {
  constructor(
    readonly kind: ModelFailureKind,
    message: string,
    readonly fallbackUsed = false,
  ) {
    super(message)
    this.name = 'ModelFailure'
  }

  static of(error: unknown): ModelFailure {
    return error instanceof ModelFailure ? error : new ModelFailure('provider_error', String(error))
  }
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
}

/** 채팅 한 질문(008 research R6). 제출 도구 없이 글로 답하고, 글은 sink로 흘린다 */
export interface ChatRunInput {
  instructions: string
  messages: ChatMessage[]
  tools: AgentTool[]
  maxToolCalls: number
  timeoutMs: number
  primary: ModelChoice
  fallback: ModelChoice | null
  /** 멈춤(FR-009). 걸리면 그때까지의 글로 끝낸다 */
  signal: AbortSignal
}

export interface ChatSink {
  /** 새 글 조각. 도구 단계 알림은 실행기가 도구를 감싸 직접 낸다 */
  delta(text: string): void
}

export interface ChatRunResult {
  text: string
  provider: ModelChoice['provider']
  model: string
  fallbackUsed: boolean
  limitReached: boolean
  aborted: boolean
}

/** AI 제공자 추상화(헌장 VII, research R1). 구현: AI SDK(live), 각본(scripted) */
export interface AdvisorModel {
  /** 이 제공자를 지금 쓸 수 있는지(키·설정) */
  configured(provider: ModelChoice['provider']): boolean
  run(input: AgentRunInput): Promise<AgentRunResult>
  /**
   * 채팅 답을 흘린다. 글이 한 글자도 나오기 전 실패면 대체 제공자로 처음부터 한 번 다시 하고,
   * 글이 나온 뒤 실패면 ModelFailure를 던진다(반쪽 글 두 개를 보이지 않기 위해).
   */
  stream(input: ChatRunInput, sink: ChatSink): Promise<ChatRunResult>
}
export const ADVISOR_MODEL = Symbol('ADVISOR_MODEL')

export function assertAiAvailable(
  settings: { enabled: boolean; primaryProvider: ModelChoice['provider'] },
  model: Pick<AdvisorModel, 'configured'>,
): void {
  if (!settings.enabled) throw new DomainError('ai-disabled', 'AI 기능이 꺼져 있음')
  if (!model.configured(settings.primaryProvider)) throw new DomainError('ai-unavailable', '제공자 키 없음')
}

/** 설정의 기본·대체 모델. 대체는 키가 있을 때만 */
export function modelChoices(
  settings: {
    primaryProvider: ModelChoice['provider']
    primaryModel: string
    fallbackProvider: ModelChoice['provider'] | null
    fallbackModel: string | null
  },
  model: Pick<AdvisorModel, 'configured'>,
): { primary: ModelChoice; fallback: ModelChoice | null } {
  return {
    primary: { provider: settings.primaryProvider, model: settings.primaryModel },
    fallback:
      settings.fallbackProvider && settings.fallbackModel && model.configured(settings.fallbackProvider)
        ? { provider: settings.fallbackProvider, model: settings.fallbackModel }
        : null,
  }
}

/** 첨부 객체 저장소(research R4, ADR-0024) */
export interface ObjectStorage {
  readonly available: boolean
  uploadUrl(key: string, mediaType: string, sizeBytes: number): Promise<{ url: string; expiresAt: Date }>
  downloadUrl(key: string, fileName: string): Promise<string>
  read(key: string): Promise<Uint8Array | null>
  remove(key: string): Promise<void>
}
export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE')

/** 응답 뒤에 이어서 할 일(research R3). Vercel은 waitUntil, 로컬·테스트는 같은 프로세스 */
export interface BackgroundRunner {
  run(name: string, task: () => Promise<void>): void
}
export const BACKGROUND_RUNNER = Symbol('BACKGROUND_RUNNER')
