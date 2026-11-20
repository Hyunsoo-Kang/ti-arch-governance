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
