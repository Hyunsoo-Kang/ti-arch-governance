import type { AdvisorModel, AgentRunResult } from '../application/ports.js'
import { ModelFailure } from '../application/ports.js'

/** 실제 제공자 어댑터가 없거나 키가 없을 때. 요청은 ai-unavailable로 거부된다 */
export class UnconfiguredModel implements AdvisorModel {
  configured(): boolean {
    return false
  }
  run(): Promise<AgentRunResult> {
    return Promise.reject(new ModelFailure('provider_error', 'AI 제공자가 설정되지 않음'))
  }
}
