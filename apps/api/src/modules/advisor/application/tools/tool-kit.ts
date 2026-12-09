import { z } from 'zod'
import type { Subject } from '../../../../shared/authz/index.js'
import type { ScopeTarget } from '../../domain/scope.js'
import type { AgentTool } from '../ports.js'
import type { TransferGate } from '../transfer-policy.js'

/** 도구 출력 최대 크기(research R6) */
export const OUTPUT_MAX = 12_000
/** 한 번에 돌려주는 최대 건수 */
export const RESULT_MAX = 20

export interface ToolContext {
  actor: Subject
  phase: 'scoping' | 'research' | 'proposal'
  /** 요청 범위(확정 전이면 부문·프로젝트 null) */
  target: ScopeTarget & { projectKey: string | null }
  gate: TransferGate
}

/** 도구 하나의 결과: 모델에 줄 값 + 기록용 메타 */
export interface ToolResult {
  output: unknown
  /** 이 호출이 돌려준 `CODE@vN`(인용 검증의 seen 집합, R5) */
  citations: string[]
  excluded?: number
  truncated?: boolean
}

export interface ToolSpec<I> {
  name: string
  description: string
  input: z.ZodType<I>
  run: (input: I, ctx: ToolContext) => Promise<ToolResult>
}

export interface ToolCallRecord {
  tool: string
  args: unknown
  citations: string[]
  excluded: number
  truncated: boolean
  durationMs: number
  error: string | null
}

/** 출력 크기를 지키고 호출을 기록하는 AgentTool로 감싼다 */
export function bind<I>(
  spec: ToolSpec<I>,
  ctx: ToolContext,
  record: (call: ToolCallRecord) => Promise<void>,
): AgentTool<I> {
  return {
    name: spec.name,
    description: spec.description,
    input: spec.input,
    execute: async (input) => {
      const started = Date.now()
      try {
        const result = await spec.run(input, ctx)
        const json = JSON.stringify(result.output)
        const cut = json.length > OUTPUT_MAX
        await record({
          tool: spec.name,
          args: input,
          citations: [...new Set(result.citations)],
          excluded: result.excluded ?? 0,
          truncated: Boolean(result.truncated) || cut,
          durationMs: Date.now() - started,
          error: null,
        })
        return cut ? `${json.slice(0, OUTPUT_MAX)}…(잘림)` : result.output
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        await record({
          tool: spec.name,
          args: input,
          citations: [],
          excluded: 0,
          truncated: false,
          durationMs: Date.now() - started,
          error: message.slice(0, 300),
        })
        throw error
      }
    },
  }
}

/** 기록 없이 입력만 받는 제출 도구 */
export function submitTool<I>(name: string, description: string, input: z.ZodType<I>): AgentTool<I> {
  return { name, description, input, execute: () => Promise.resolve({ ok: true }) }
}

export const citationBase = (citation: string): string => citation.split(' ')[0] ?? citation

export const divisionCode = z
  .string()
  .regex(/^[A-Z]+$/)
  .max(10)
