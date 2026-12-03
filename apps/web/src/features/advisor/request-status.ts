import type { Schemas } from '@tig/api-client'

export type AiRequestStatus = Schemas['AiRequestStatus']

const RUNNING: ReadonlySet<AiRequestStatus> = new Set(['queued', 'scoping', 'researching', 'verifying'])

export const isRunning = (status: AiRequestStatus | undefined): boolean =>
  status !== undefined && RUNNING.has(status)

export const REQUEST_STEPS = ['scoping', 'researching', 'verifying', 'completed'] as const

export type StepMode = 'run' | 'wait' | 'failed' | 'canceled'

export function stepPosition(status: AiRequestStatus, toolCalls: number): { at: number; mode: StepMode } {
  switch (status) {
    case 'completed':
      return { at: REQUEST_STEPS.length, mode: 'run' }
    case 'awaiting_scope':
      return { at: 0, mode: 'wait' }
    case 'researching':
      return { at: 1, mode: 'run' }
    case 'verifying':
      return { at: 2, mode: 'run' }
    case 'failed':
      return { at: toolCalls > 0 ? 1 : 0, mode: 'failed' }
    case 'canceled':
      return { at: 0, mode: 'canceled' }
    case 'queued':
    case 'scoping':
      return { at: 0, mode: 'run' }
    default: {
      const unknown: never = status
      return unknown
    }
  }
}
