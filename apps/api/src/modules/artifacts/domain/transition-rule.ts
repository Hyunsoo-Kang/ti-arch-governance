import type { ArtifactResource, ArtifactType, Subject } from '../../../shared/authz/index.js'
import type { VersionStatus } from './version-status.js'

export interface TransitionContext {
  type: ArtifactType
  code: string
  versionNo: number
  from: VersionStatus
  to: VersionStatus
  actor: Subject
  resource: ArtifactResource
  reason: string | null
  /** 버전 본문 스키마. 영역 규칙이 자기 영역 문서인지 가린다 */
  bodySchema: string
}

export type TransitionRule = (context: TransitionContext) => void

export const TRANSITION_RULES = Symbol('TRANSITION_RULES')

export class TransitionRules {
  private readonly rules = new Map<ArtifactType, TransitionRule>()

  register(type: ArtifactType, rule: TransitionRule): void {
    this.rules.set(type, rule)
  }

  check(context: TransitionContext): void {
    this.rules.get(context.type)?.(context)
  }
}
