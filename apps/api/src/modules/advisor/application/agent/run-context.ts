import type { Subject } from '../../../../shared/authz/index.js'
import type { Settings } from '../../infrastructure/ai-settings.store.js'
import type { RequestRow } from '../../infrastructure/request.store.js'
import type { AgentRunResult } from '../ports.js'
import type { ToolContext } from '../tools/tool-kit.js'
import type { TransferGate } from '../transfer-policy.js'

export interface RunContext {
  request: RequestRow
  actor: Subject
  settings: Settings
  gate: TransferGate
  started: number
}

export const NO_TARGET: ToolContext['target'] = {
  divisionCode: null,
  projectId: null,
  projectKey: null,
  projectSystemIds: [],
}

export const runMeta = (result: AgentRunResult) => ({
  provider: result.provider,
  model: result.model,
  fallbackUsed: result.fallbackUsed,
  limitReached: result.limitReached,
})

export const projectKeyOf = (request: RequestRow): string | null =>
  request.project ? `${request.project.division.code}/${request.project.code}` : null
