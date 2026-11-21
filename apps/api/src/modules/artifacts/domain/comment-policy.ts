import type { ArtifactResource, ArtifactType, Subject } from '../../../shared/authz/index.js'

export interface CommentContext {
  versionId: string
  resource: ArtifactResource
}

export interface CommentPolicy {
  canWrite(subject: Subject, context: CommentContext): boolean | Promise<boolean>
  recipients?(context: CommentContext): string[] | Promise<string[]>
}

export const COMMENT_POLICIES = Symbol('COMMENT_POLICIES')

export class CommentPolicies {
  private readonly policies = new Map<ArtifactType, CommentPolicy>()

  register(type: ArtifactType, policy: CommentPolicy): void {
    this.policies.set(type, policy)
  }

  get(type: ArtifactType): CommentPolicy | undefined {
    return this.policies.get(type)
  }
}
