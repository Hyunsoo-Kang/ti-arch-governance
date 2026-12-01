import { Inject, Injectable } from '@nestjs/common'
import { authorize, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { InboxService } from '../../inbox/index.js'
import { formatCitation } from '../domain/artifact-code.js'
import {
  checkAnchor,
  checkCommentable,
  checkCommentBody,
  checkReplyTarget,
  checkResolvable,
} from '../domain/comment.js'
import { COMMENT_POLICIES, type CommentContext, type CommentPolicies } from '../domain/comment-policy.js'
import { resourceOf } from './artifact-access.js'
import { ArtifactReader, userRef } from './artifact-reader.js'
import type { UserRefView } from './artifact-views.js'

export interface CommentView {
  id: string
  author: UserRefView
  body: string
  anchor: string | null
  createdAt: string
  resolvedBy: UserRefView | null
  resolvedAt: string | null
  replies: CommentView[]
}

@Injectable()
export class CommentsService {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(COMMENT_POLICIES) private readonly policies: CommentPolicies,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list(actor: Subject, code: string, versionNo: number): Promise<CommentView[]> {
    const { version } = await this.context(actor, code, versionNo)
    const rows = await this.db.client.artifactComment.findMany({
      where: { versionId: version.id },
      orderBy: { createdAt: 'asc' },
    })
    const users = await this.reader.users(rows.flatMap((r) => [r.authorId, r.resolvedBy]))
    const view = (r: (typeof rows)[number]): CommentView => ({
      id: r.id,
      author: userRef(users, r.authorId),
      body: r.body,
      anchor: r.anchor,
      createdAt: r.createdAt.toISOString(),
      resolvedBy: r.resolvedBy ? userRef(users, r.resolvedBy) : null,
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      replies: rows.filter((c) => c.parentId === r.id).map(view),
    })
    return rows.filter((r) => r.parentId === null).map(view)
  }

  unresolvedCount(versionId: string): Promise<number> {
    return this.db.client.artifactComment.count({ where: { versionId, parentId: null, resolvedAt: null } })
  }

  async add(
    actor: Subject,
    code: string,
    versionNo: number,
    input: { body: string; parentId?: string | undefined; anchor?: string | undefined },
  ): Promise<CommentView> {
    return this.db.transaction(async () => {
      const { version, context } = await this.context(actor, code, versionNo)
      checkCommentable(version)
      await this.requireWrite(actor, code, context)
      const body = checkCommentBody(input.body)
      let anchor = checkAnchor(input.anchor)
      if (input.parentId) {
        const parent = await this.db.client.artifactComment.findUnique({ where: { id: input.parentId } })
        if (!parent) throw new DomainError('not-found', '댓글 없음')
        checkReplyTarget(parent, version.id)
        anchor = parent.anchor
      }
      const row = await this.db.client.artifactComment.create({
        data: {
          versionId: version.id,
          parentId: input.parentId ?? null,
          authorId: actor.userId,
          body,
          anchor,
        },
      })
      await this.audit.record({
        action: 'artifact.comment_added',
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo), commentId: row.id, parentId: row.parentId },
      })
      const recipients = (await this.policies.get(context.resource.type)?.recipients?.(context)) ?? []
      for (const recipientId of new Set(recipients)) {
        if (recipientId === actor.userId) continue
        await this.inbox.notify({
          recipientId,
          kind: 'comment_added',
          title: `${formatCitation(code, versionNo)}에 새 댓글`,
          link: this.linkOf(code, context.resource.type),
        })
      }
      const users = await this.reader.users([actor.userId])
      return {
        id: row.id,
        author: userRef(users, actor.userId),
        body: row.body,
        anchor: row.anchor,
        createdAt: row.createdAt.toISOString(),
        resolvedBy: null,
        resolvedAt: null,
        replies: [],
      }
    })
  }

  async setResolved(actor: Subject, code: string, commentId: string, resolved: boolean): Promise<void> {
    await this.db.transaction(async () => {
      const comment = await this.db.client.artifactComment.findUnique({
        where: { id: commentId },
        include: { version: { select: { versionNo: true } } },
      })
      if (!comment) throw new DomainError('not-found', '댓글 없음')
      const { version, context } = await this.context(actor, code, comment.version.versionNo)
      if (version.id !== comment.versionId) throw new DomainError('not-found', '댓글 없음')
      checkResolvable(comment)
      checkCommentable(version)
      if (comment.authorId !== actor.userId) await this.requireWrite(actor, code, context)
      if (resolved === (comment.resolvedAt !== null)) return
      await this.db.client.artifactComment.update({
        where: { id: commentId },
        data: resolved
          ? { resolvedBy: actor.userId, resolvedAt: new Date() }
          : { resolvedBy: null, resolvedAt: null },
      })
      await this.audit.record({
        action: resolved ? 'artifact.comment_resolved' : 'artifact.comment_reopened',
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, comment.version.versionNo), commentId },
      })
    })
  }

  private async context(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const context: CommentContext = {
      versionId: version.id,
      resource: resourceOf(artifact.snapshot, version),
    }
    return { version, context }
  }

  private async requireWrite(actor: Subject, code: string, context: CommentContext): Promise<void> {
    const policy = this.policies.get(context.resource.type)
    const allowed = policy
      ? await policy.canWrite(actor, context)
      : authorize(actor, 'artifact.write', context.resource) ||
        authorize(actor, 'artifact.review', context.resource)
    if (!allowed) throw new DomainError('forbidden', `${code} 댓글 권한 없음`)
  }

  private linkOf(code: string, type: string): string {
    if (type === 'PRN') return `/principles/${code}`
    if (type === 'BSL') return `/baselines/${code}`
    if (type === 'ADR') return `/adrs/${code}`
    if (type === 'REV') return `/reviews/${code}`
    if (type === 'CMP') return `/compliance/${code}`
    return `/artifacts/${code}`
  }
}
