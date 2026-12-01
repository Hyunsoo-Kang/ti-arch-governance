import type { z } from 'zod'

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
  provider: 'anthropic' | 'google'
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

export type ModelFailureKind = 'timeout' | 'provider_error' | 'invalid_output'

export class ModelFailure extends Error {
  constructor(
    readonly kind: ModelFailureKind,
    message: string,
    readonly fallbackUsed = false,
  ) {
    super(message)
    this.name = 'ModelFailure'
  }
}

/** AI 제공자 추상화(헌장 VII, research R1). 구현: AI SDK(live), 각본(scripted) */
export interface AdvisorModel {
  /** 이 제공자를 지금 쓸 수 있는지(키·설정) */
  configured(provider: ModelChoice['provider']): boolean
  run(input: AgentRunInput): Promise<AgentRunResult>
}
export const ADVISOR_MODEL = Symbol('ADVISOR_MODEL')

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
