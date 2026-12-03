import type { ToolCallRecord } from '../application/tools/tool-kit.js'

export const toolCallRow = (call: ToolCallRecord) => ({
  tool: call.tool,
  args: call.args ?? {},
  returnedCitations: call.citations,
  excludedByPolicy: call.excluded,
  truncated: call.truncated,
  durationMs: call.durationMs,
  error: call.error,
})
