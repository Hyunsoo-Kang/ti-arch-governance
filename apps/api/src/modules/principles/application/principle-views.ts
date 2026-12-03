import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  authorize,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  ArtifactReader,
  COMMENT_POLICIES,
  type CommentPolicies,
  CommentsService,
  etagOf,
  formatCitation,
  GetLinksQuery,
  isEditableVersion,
  type LinkView,
  type UserRefView,
  userRef,
  type VersionStatus,
} from '../../artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { canEditPrinciple } from '../domain/principle-access.js'
import {
  parseAnyBody,
  PRINCIPLE_SCHEMA,
  type PrincipleBodyV2,
  type PrincipleSchema,
  type PrincipleScope,
} from '../domain/principle-body.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'

type Artifact = Awaited<ReturnType<ArtifactReader['visible']>>['artifact']
type Version = Artifact['versions'][number]

export interface ReviewerView {
  user: UserRefView
  decision: 'pending' | 'approved' | 'rejected'
  comment: string | null
  decidedAt: string | null
  removed: boolean
  divisionCodes: DivisionCode[]
}

export interface ReviewRequestView {
  id: string
  kind: 'approve' | 'deprecate'
  status: 'open' | 'approved' | 'rejected' | 'withdrawn'
  reason: string | null
  replacementCode: string | null
  requestedBy: UserRefView
  requestedAt: string
  reviewers: ReviewerView[]
}

export type ActionableView = Omit<PrincipleBodyV2, 'scope'>

/** 버전 본문을 화면 모양으로. @2면 actionable을 채우고 @1 칸(근거·시사점)은 빈 글이다 */
export interface PrincipleBodyView {
  bodySchema: PrincipleSchema
  statement: string
  rationale: string
  implications: string
  actionable: ActionableView | null
  scope: PrincipleScope
}

export function bodyView(bodySchema: string, raw: unknown): PrincipleBodyView {
  const parsed = parseAnyBody(bodySchema, raw)
  if (parsed.schema === PRINCIPLE_SCHEMA) {
    const { scope, ...actionable } = parsed.body
    return {
      bodySchema: parsed.schema,
      statement: actionable.statement,
      rationale: '',
      implications: '',
      actionable,
      scope,
    }
  }
  const { statement, rationale, implications, scope } = parsed.body
  return { bodySchema: parsed.schema, statement, rationale, implications, actionable: null, scope }
}

export interface PrincipleVersionView extends PrincipleBodyView {
  code: string
  area: ArchitectArea
  versionNo: number
  citation: string
  name: string
  status: VersionStatus
  needsReview: boolean
  latestApprovedVersionNo: number | null
  author: UserRefView
  editors: UserRefView[]
  approvedAt: string | null
  createdAt: string
  related: LinkView[]
  reviewRequest: ReviewRequestView | null
  unresolvedComments: number
  etag: string
  permissions: {
    edit: boolean
    requestReview: boolean
    manageReview: boolean
    decide: boolean
    revise: boolean
    deprecate: boolean
    comment: boolean
    metadata: boolean
    export: boolean
  }
}

export function reviewerDivisions(subject: Subject | null, area: ArchitectArea): DivisionCode[] {
  if (!subject?.active) return []
  return subject.assignments.flatMap((a) =>
    a.role === 'architect' && a.architectArea === area && a.divisionCode ? [a.divisionCode] : [],
  )
}

@Injectable()
export class PrincipleViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(GetLinksQuery) private readonly links: GetLinksQuery,
    @Inject(CommentsService) private readonly comments: CommentsService,
    @Inject(COMMENT_POLICIES) private readonly commentPolicies: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
  ) {}

  async load(actor: Subject, code: string) {
    const visible = await this.reader.visible(actor, code)
    if (visible.artifact.snapshot.type !== 'PRN') throw new DomainError('not-found', '원칙 없음')
    return visible
  }

  async version(actor: Subject, code: string, versionNo: number): Promise<PrincipleVersionView> {
    const { artifact, versions } = await this.load(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return this.build(actor, artifact, version)
  }

  async build(actor: Subject, artifact: Artifact, version: Version): Promise<PrincipleVersionView> {
    const s = artifact.snapshot
    const area = s.architectArea as ArchitectArea
    const body = bodyView(version.bodySchema, version.body)
    const [editorMap, requests, related, unresolved] = await Promise.all([
      this.reviews.editors([version.id]),
      this.reviews.requests([version.id]),
      this.links.execute(actor, s.code, version.versionNo),
      this.comments.unresolvedCount(version.id),
    ])
    const editors = editorMap.get(version.id) ?? []
    const request = [...requests].reverse().find((r) => r.status === 'open') ?? requests.at(-1) ?? null
    const users = await this.reader.users([
      version.createdBy,
      ...editors,
      ...(request ? [request.requestedBy, ...request.reviewers.map((r) => r.userId)] : []),
    ])
    const reviewRequest = request ? await this.requestView(request, area, users) : null
    return {
      code: s.code,
      area,
      versionNo: version.versionNo,
      citation: formatCitation(s.code, version.versionNo),
      name: version.title,
      ...body,
      status: version.status,
      needsReview: version.needsReviewSince !== null,
      latestApprovedVersionNo: s.approvedVersionNo,
      author: userRef(users, version.createdBy),
      editors: editors.map((id) => userRef(users, id)),
      approvedAt: version.approvedAt?.toISOString() ?? null,
      createdAt: version.createdAt.toISOString(),
      related: related.upstream.filter((l) => l.relation === 'relates'),
      reviewRequest,
      unresolvedComments: unresolved,
      etag: etagOf(version.lock),
      permissions: await this.permissionsOf(actor, artifact, version, request),
    }
  }

  private async permissionsOf(
    actor: Subject,
    artifact: Artifact,
    version: Version,
    request: ReviewRequestRow | null,
  ): Promise<PrincipleVersionView['permissions']> {
    const s = artifact.snapshot
    const area = s.architectArea as ArchitectArea
    const canEdit = s.lifecycle === 'active' && canEditPrinciple(actor, area, s.divisionCodes)
    const open = request?.status === 'open' ? request : null
    const resource = {
      type: s.type,
      architectArea: s.architectArea,
      divisionCodes: s.divisionCodes,
      authorId: s.authorId,
      ownerId: s.ownerId,
      participantIds: version.participantIds,
      approved: Boolean(version.approvedAt),
    }
    const commentPolicy = this.commentPolicies.get('PRN')
    const commentable = !version.approvedAt && !['superseded', 'deprecated'].includes(version.status)
    const openDraft = artifact.versions.some((v) => !v.approvedAt && v.versionNo > version.versionNo)
    return {
      edit: canEdit && isEditableVersion(version),
      requestReview: canEdit && isEditableVersion(version) && !open,
      manageReview: canEdit && open !== null,
      decide: Boolean(
        open?.reviewers.some((r) => r.userId === actor.userId && r.decision === 'pending' && !r.removedAt),
      ),
      revise:
        canEdit && version.status === 'approved' && s.approvedVersionNo === version.versionNo && !openDraft,
      deprecate: canEdit,
      comment:
        commentable &&
        (commentPolicy
          ? await commentPolicy.canWrite(actor, { versionId: version.id, resource })
          : authorize(actor, 'artifact.write', resource)),
      metadata: s.lifecycle === 'active' && authorize(actor, 'artifact.metadata', resource),
      export: Boolean(version.approvedAt) && authorize(actor, 'artifact.export', resource),
    }
  }

  private async requestView(
    request: ReviewRequestRow,
    area: ArchitectArea,
    users: Map<string, UserRefView>,
  ): Promise<ReviewRequestView> {
    const subjects = new Map(
      await Promise.all(
        request.reviewers.map(async (r) => [r.userId, await this.subjects.load(r.userId)] as const),
      ),
    )
    const replacement = request.replacementArtifactId
      ? await this.reader.codeOf(request.replacementArtifactId)
      : null
    return {
      id: request.id,
      kind: request.kind,
      status: request.status,
      reason: request.reason,
      replacementCode: replacement,
      requestedBy: userRef(users, request.requestedBy),
      requestedAt: request.requestedAt.toISOString(),
      reviewers: request.reviewers.map((r) => ({
        user: userRef(users, r.userId),
        decision: r.decision,
        comment: r.comment,
        decidedAt: r.decidedAt?.toISOString() ?? null,
        removed: r.removedAt !== null,
        divisionCodes: reviewerDivisions(subjects.get(r.userId) ?? null, area),
      })),
    }
  }
}
