import {
  authorize,
  type ArtifactResource,
  type ArtifactType,
  type Subject,
} from '../../../shared/authz/index.js'
import { isCommentable } from './comment.js'
import type { VersionStatus } from './version-status.js'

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

  /** 댓글 쓰기 권한 — 종류별 정책이 없으면 작성자·검토자. 댓글 서비스(강제)와 화면 권한(표시)이 이 하나를 쓴다 */
  async canWrite(subject: Subject, context: CommentContext): Promise<boolean> {
    const policy = this.policies.get(context.resource.type)
    if (policy) return policy.canWrite(subject, context)
    return (
      authorize(subject, 'artifact.write', context.resource) ||
      authorize(subject, 'artifact.review', context.resource)
    )
  }

  /** 화면의 댓글 권한: 확정되지 않은 버전이고 쓰기 권한이 있을 때 */
  async allows(
    subject: Subject,
    version: { id: string; status: VersionStatus; approvedAt: Date | null },
    resource: ArtifactResource,
  ): Promise<boolean> {
    return isCommentable(version) && this.canWrite(subject, { versionId: version.id, resource })
  }
}
