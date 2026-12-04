import type { ToolCallRecord } from '../application/tools/tool-kit.js'
import type { ToolCallEntry } from '../domain/request-record.js'

export const toolCallRow = (call: ToolCallRecord) => ({
  tool: call.tool,
  args: call.args ?? {},
  returnedCitations: call.citations,
  excludedByPolicy: call.excluded,
  truncated: call.truncated,
  durationMs: call.durationMs,
  error: call.error,
})

/** ai_tool_call에서 읽을 열(요청·대화 턴 공통) */
export const toolCallSelect = {
  seq: true,
  phase: true,
  tool: true,
  args: true,
  returnedCitations: true,
  excludedByPolicy: true,
  truncated: true,
  durationMs: true,
  error: true,
} as const

/** DB 행 → 응용 모델. 바깥으로는 Prisma 행이 아니라 이 모양만 나간다 */
export const toolCallEntry = (row: ToolCallEntry): ToolCallEntry => ({
  seq: row.seq,
  phase: row.phase,
  tool: row.tool,
  args: row.args,
  returnedCitations: row.returnedCitations,
  excludedByPolicy: row.excludedByPolicy,
  truncated: row.truncated,
  durationMs: row.durationMs,
  error: row.error,
})
