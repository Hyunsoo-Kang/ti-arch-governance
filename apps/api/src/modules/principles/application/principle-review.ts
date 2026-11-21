import { createHash } from 'node:crypto'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, CommentsService, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { ArchitectDirectory, SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { firstRank } from '../domain/catalog-rank.js'
import { canEditPrinciple } from '../domain/principle-access.js'
import { parseBody, requireComplete, scopeDivisions } from '../domain/principle-body.js'
import { insidePrinciples } from '../domain/principle-context.js'
import {
  checkDecider,
  checkReason,
  checkRemovable,
  missingCoverage,
  outcomeOf,
  type ReviewerState,
} from '../domain/review.js'
import {
  PRINCIPLE_REPOSITORY,
  type PrincipleRepository,
  type ReviewRequestRow,
} from './principle.repository.js'
import { PrincipleWriter } from './principle-writer.js'

export const PRINCIPLE_REVIEW = 'principle_review'
export const PRINCIPLE_DEPRECATION_REVIEW = 'principle_deprecation_review'
export const PRINCIPLE_REJECTED = 'principle_rejected'
export const PRINCIPLE_REVIEWER_NEEDED = 'principle_reviewer_needed'
export const PRINCIPLE_APPROVED = 'principle_approved'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Version = Loaded['artifact']['versions'][number]

const link = (code: string) => `/principles/${code}`
const stateOf = (request: ReviewRequestRow): ReviewerState[] =>
  request.reviewers.map((r) => ({ userId: r.userId, decision: r.decision, removed: r.removedAt !== null }))

@Injectable()
export class PrincipleReview implements OnModuleInit {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(CommentsService) private readonly comments: CommentsService,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(PrincipleWriter) private readonly writer: PrincipleWriter,
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.events.on('user.role_revoked', ({ userId }) => this.onReviewerLost(userId))
    this.events.on('user.deactivated', ({ userId }) => this.onReviewerLost(userId))
  }

  async candidates(actor: Subject, code: string, versionNo: number) {
    const { artifact, version } = await this.load(actor, code, versionNo)
    return this.candidatesFor(artifact, version)
  }

  async request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ): Promise<void> {
    await insidePrinciples(() =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(actor, code, versionNo)
        this.requireEditor(actor, artifact)
        if (!['draft', 'rejected'].includes(version.status) || version.approvedAt)
          throw new DomainError('conflict', '작성 중·반려 버전만 검토를 요청할 수 있음')
        if (ifMatch !== undefined && ifMatch !== `"${version.lock}"`)
          throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        if (await this.principles.openRequest(version.id)) throw new DomainError('conflict', '이미 검토 중')
        const body = parseBody(version.body)
        requireComplete(version.title, body)
        const reviewers = await this.validReviewers(artifact, version, reviewerIds)

        await this.principles.createRequest({
          versionId: version.id,
          kind: 'approve',
          requestedBy: actor.userId,
          reason: null,
          replacementArtifactId: null,
          reviewerIds: reviewers,
        })
        await this.kernel.transition(actor, code, versionNo, 'in_review')
        await this.kernel.setParticipants(actor, code, versionNo, reviewers)
        await this.inbox.completeWorkItems({
          kind: PRINCIPLE_REJECTED,
          sourceArtifactId: artifact.snapshot.id,
        })
        await this.inbox.completeWorkItems({
          kind: PRINCIPLE_REVIEWER_NEEDED,
          sourceArtifactId: artifact.snapshot.id,
        })
        for (const userId of reviewers) await this.assignReview(userId, code, versionNo, artifact.snapshot.id)
        await this.audit.record({
          action: 'principle.review_requested',
          targetType: 'artifact',
          targetId: code,
          after: {
            citation: formatCitation(code, versionNo),
            reviewerIds: reviewers,
            bodyHash: createHash('sha256').update(JSON.stringify(version.body)).digest('hex'),
          },
        })
      }),
    )
  }

  async requestDeprecation(
    actor: Subject,
    code: string,
    input: { reason: string; replacementCode?: string | undefined; reviewerIds?: string[] | undefined },
  ): Promise<'requested' | 'deprecated'> {
    return insidePrinciples(() =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'PRN') throw new DomainError('not-found', '원칙 없음')
        this.requireEditor(actor, artifact)
        const reason = checkReason(input.reason)
        let replacementId: string | null = null
        if (input.replacementCode) {
          if (input.replacementCode === code) throw this.replacementError()
          const target = await this.reader.visible(actor, input.replacementCode).catch(() => null)
          if (
            !target ||
            target.artifact.snapshot.type !== 'PRN' ||
            target.artifact.snapshot.lifecycle !== 'active' ||
            !target.artifact.approved
          )
            throw this.replacementError()
          replacementId = target.artifact.snapshot.id
        }
        await this.audit.record({
          action: 'principle.deprecation_requested',
          targetType: 'artifact',
          targetId: code,
          after: { reason, replacementCode: input.replacementCode ?? null },
        })
        const approved = artifact.approved
        if (!approved) {
          await this.kernel.deprecate(actor, code, reason, input.replacementCode ?? null)
          await this.principles.setReplacement(artifact.snapshot.id, replacementId)
          return 'deprecated'
        }
        if (await this.principles.openRequest(approved.id))
          throw new DomainError('conflict', '이미 폐기 검토 중')
        const reviewers = await this.validReviewers(artifact, approved, input.reviewerIds ?? [], [
          actor.userId,
        ])
        await this.principles.createRequest({
          versionId: approved.id,
          kind: 'deprecate',
          requestedBy: actor.userId,
          reason,
          replacementArtifactId: replacementId,
          reviewerIds: reviewers,
        })
        for (const userId of reviewers)
          await this.assignReview(
            userId,
            code,
            approved.versionNo,
            artifact.snapshot.id,
            PRINCIPLE_DEPRECATION_REVIEW,
          )
        return 'requested'
      }),
    )
  }

  async withdraw(actor: Subject, code: string, versionNo: number): Promise<void> {
    await insidePrinciples(() =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(actor, code, versionNo)
        this.requireEditor(actor, artifact)
        const request = await this.openApproval(version)
        await this.principles.closeRequest(request.id, 'withdrawn', new Date())
        await this.kernel.transition(actor, code, versionNo, 'draft')
        await this.inbox.completeWorkItems({ kind: PRINCIPLE_REVIEW, sourceArtifactId: artifact.snapshot.id })
        await this.audit.record({
          action: 'principle.review_withdrawn',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo) },
        })
      }),
    )
  }

  async addReviewers(
    actor: Subject,
    code: string,
    versionNo: number,
    userIds: readonly string[],
  ): Promise<void> {
    await this.db.transaction(async () => {
      const { artifact, version } = await this.load(actor, code, versionNo)
      this.requireEditor(actor, artifact)
      const request = await this.openRequestOf(version)
      const fresh = userIds.filter((id) => !request.reviewers.some((r) => r.userId === id && !r.removedAt))
      await this.validReviewers(artifact, version, [
        ...request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId),
        ...fresh,
      ])
      await this.principles.addReviewers(request.id, fresh, actor.userId)
      await this.kernel.setParticipants(actor, code, versionNo, await this.activeReviewers(version))
      const kind = request.kind === 'approve' ? PRINCIPLE_REVIEW : PRINCIPLE_DEPRECATION_REVIEW
      for (const userId of fresh) await this.assignReview(userId, code, versionNo, artifact.snapshot.id, kind)
      await this.inbox.completeWorkItems({
        kind: PRINCIPLE_REVIEWER_NEEDED,
        sourceArtifactId: artifact.snapshot.id,
      })
      for (const userId of fresh)
        await this.audit.record({
          action: 'principle.reviewer_added',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), userId },
        })
    })
  }

  async removeReviewer(actor: Subject, code: string, versionNo: number, userId: string): Promise<void> {
    await this.db.transaction(async () => {
      const { artifact, version } = await this.load(actor, code, versionNo)
      this.requireEditor(actor, artifact)
      const request = await this.openRequestOf(version)
      const reviewer = stateOf(request).find((r) => r.userId === userId && !r.removed)
      if (!reviewer) throw new DomainError('not-found', '검토자 없음')
      checkRemovable(reviewer)
      const remaining = stateOf(request).filter((r) => !r.removed && r.userId !== userId)
      const missing = missingCoverage(
        scopeDivisions(parseBody(version.body).scope),
        remaining,
        await this.divisionsOf(
          artifact,
          remaining.map((r) => r.userId),
        ),
      )
      if (missing.length > 0 || remaining.length === 0)
        throw new DomainError('conflict', `빼면 ${missing.join(', ') || '검토자'} 부문 검토자가 없어짐`)
      await this.principles.removeReviewer(request.id, userId, new Date())
      await this.inbox.completeWorkItems({
        kind: request.kind === 'approve' ? PRINCIPLE_REVIEW : PRINCIPLE_DEPRECATION_REVIEW,
        sourceArtifactId: artifact.snapshot.id,
        assigneeId: userId,
      })
      await this.kernel.setParticipants(actor, code, versionNo, await this.activeReviewers(version))
      await this.audit.record({
        action: 'principle.reviewer_removed',
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo), userId, reason: 'requester' },
      })
      await this.settle(actor, code, versionNo)
    })
  }

  async decide(
    actor: Subject,
    code: string,
    versionNo: number,
    input: {
      decision: 'approve' | 'reject'
      comment?: string | undefined
      acknowledgeUnresolved?: boolean | undefined
    },
  ): Promise<void> {
    await insidePrinciples(() =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(actor, code, versionNo)
        const request = await this.openRequestOf(version)
        const me = request.reviewers.find((r) => r.userId === actor.userId && !r.removedAt)
        if (!me || me.decision !== 'pending') throw new DomainError('forbidden', '지정 검토자가 아님')
        if (request.kind === 'deprecate') {
          if (actor.userId === request.requestedBy)
            throw new DomainError('forbidden', '폐기 요청자는 결정할 수 없음')
        } else {
          const editors = (await this.principles.editors([version.id])).get(version.id) ?? []
          checkDecider(actor.userId, version.createdBy, editors)
        }
        const comment =
          input.decision === 'reject' ? checkReason(input.comment ?? '') : input.comment?.trim() || null
        if (input.decision === 'approve' && request.kind === 'approve' && !input.acknowledgeUnresolved) {
          const unresolved = await this.comments.unresolvedCount(version.id)
          if (unresolved > 0)
            throw new DomainError('unresolved-comments', `해결 안 된 댓글 ${unresolved}개`, {
              errors: [{ field: 'acknowledgeUnresolved', message: String(unresolved) }],
            })
        }
        await this.principles.decide(
          request.id,
          actor.userId,
          input.decision === 'approve' ? 'approved' : 'rejected',
          comment,
          new Date(),
        )
        await this.inbox.completeWorkItems({
          kind: request.kind === 'approve' ? PRINCIPLE_REVIEW : PRINCIPLE_DEPRECATION_REVIEW,
          sourceArtifactId: artifact.snapshot.id,
          assigneeId: actor.userId,
        })
        await this.audit.record({
          action: 'principle.review_decided',
          targetType: 'artifact',
          targetId: code,
          after: {
            citation: formatCitation(code, versionNo),
            kind: request.kind,
            decision: input.decision,
            comment,
          },
        })
        await this.settle(actor, code, versionNo)
      }),
    )
  }

  async settle(actor: Subject, code: string, versionNo: number): Promise<void> {
    await insidePrinciples(async () => {
      const { artifact, version } = await this.load(actor, code, versionNo, true)
      const request = await this.principles.openRequest(version.id)
      if (!request) return
      const outcome = outcomeOf(stateOf(request))
      if (outcome === 'pending') return
      const now = new Date()
      const kind = request.kind === 'approve' ? PRINCIPLE_REVIEW : PRINCIPLE_DEPRECATION_REVIEW
      await this.principles.closeRequest(request.id, outcome, now)
      await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
      const editors = (await this.principles.editors([version.id])).get(version.id) ?? [version.createdBy]
      if (request.kind === 'deprecate') {
        if (outcome === 'approved') await this.onDeprecationApproved(actor, code, request)
        else
          await this.inbox.notify({
            recipientId: request.requestedBy,
            kind: PRINCIPLE_REJECTED,
            title: `${code} 폐기 요청이 반려되었습니다`,
            link: link(code),
          })
        return
      }
      if (outcome === 'approved') {
        await this.kernel.transition(actor, code, versionNo, 'approved')
        await this.writer.syncDivisions(actor, code)
        await this.onApproved(artifact.snapshot.id, artifact.snapshot.architectArea as ArchitectArea)
        for (const userId of new Set([...editors, request.requestedBy]))
          await this.inbox.notify({
            recipientId: userId,
            kind: PRINCIPLE_APPROVED,
            title: `${formatCitation(code, versionNo)} 원칙이 승인되었습니다`,
            link: link(code),
          })
        return
      }
      const reasons = request.reviewers.flatMap((r) =>
        r.decision === 'rejected' && r.comment ? [r.comment] : [],
      )
      await this.kernel.transition(actor, code, versionNo, 'rejected', reasons.join(' / ') || null)
      for (const userId of new Set([...editors, request.requestedBy]))
        await this.inbox.assign({
          assigneeId: userId,
          kind: PRINCIPLE_REJECTED,
          sourceArtifactId: artifact.snapshot.id,
          reason: reasons.join(' / '),
          title: `${formatCitation(code, versionNo)} 원칙이 반려되었습니다: ${reasons[0] ?? ''}`,
          link: link(code),
        })
    })
  }

  private async onApproved(artifactId: string, area: ArchitectArea): Promise<void> {
    const principle = await this.principles.principle(artifactId)
    if (principle && principle.catalogRank === null)
      await this.principles.setCatalogRank(artifactId, firstRank(await this.principles.maxRank(area)))
  }

  private async onDeprecationApproved(
    actor: Subject,
    code: string,
    request: ReviewRequestRow,
  ): Promise<void> {
    const replacementCode = request.replacementArtifactId
      ? await this.reader.codeOf(request.replacementArtifactId)
      : null
    await this.kernel.deprecate(actor, code, request.reason ?? '', replacementCode)
    const { artifact } = await this.reader.unchecked(code)
    await this.principles.setReplacement(artifact.snapshot.id, request.replacementArtifactId)
    await this.principles.setCatalogRank(artifact.snapshot.id, null)
    await this.inbox.notify({
      recipientId: request.requestedBy,
      kind: PRINCIPLE_APPROVED,
      title: `${code} 원칙이 폐기되었습니다`,
      link: link(code),
    })
  }

  private replacementError(): DomainError {
    return new DomainError('validation', '대체 원칙 오류', {
      errors: [{ field: 'replacementCode', message: '승인된 다른 원칙만 대체 원칙으로 지정할 수 있습니다' }],
    })
  }

  private async onReviewerLost(userId: string): Promise<void> {
    for (const request of await this.principles.openRequestsWithReviewer(userId)) {
      const located = await this.reader.locate(request.versionId)
      if (!located) continue
      const { code, versionNo } = located
      const { artifact, versions } = await this.reader.unchecked(code)
      const version = versions.find((v) => v.versionNo === versionNo)
      if (!version) continue
      const area = artifact.snapshot.architectArea as ArchitectArea
      const scope = scopeDivisions(parseBody(version.body).scope)
      const still = await this.architects.architects(area, scope)
      if (still.some((a) => a.userId === userId)) continue
      const kind = request.kind === 'approve' ? PRINCIPLE_REVIEW : PRINCIPLE_DEPRECATION_REVIEW
      await this.principles.removeReviewer(request.id, userId, new Date())
      await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id, assigneeId: userId })
      await this.audit.record({
        action: 'principle.reviewer_removed',
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo), userId, reason: 'lost-eligibility' },
      })
      const refreshed = await this.principles.openRequest(request.versionId)
      const remaining = refreshed ? stateOf(refreshed).filter((r) => !r.removed) : []
      const map = new Map(still.map((a) => [a.userId, a.divisionCodes]))
      if (remaining.length === 0 || missingCoverage(scope, remaining, map).length > 0) {
        await this.inbox.assign({
          assigneeId: request.requestedBy,
          kind: PRINCIPLE_REVIEWER_NEEDED,
          sourceArtifactId: artifact.snapshot.id,
          reason: '검토자가 자격을 잃었습니다',
          title: `${formatCitation(code, versionNo)} 검토자를 다시 지정해 주세요`,
          link: link(code),
        })
        continue
      }
      const lastApprover = [...(refreshed?.reviewers ?? [])]
        .filter((r) => r.decision === 'approved' && r.decidedAt)
        .sort((a, b) => (b.decidedAt?.getTime() ?? 0) - (a.decidedAt?.getTime() ?? 0))[0]
      const actor = lastApprover ? await this.subjects.load(lastApprover.userId) : null
      if (actor) await this.settle(actor, code, versionNo)
    }
  }

  private async load(actor: Subject, code: string, versionNo: number, system = false) {
    const { artifact, versions } = system
      ? await this.reader.unchecked(code)
      : await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'PRN') throw new DomainError('not-found', '원칙 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  private requireEditor(actor: Subject, artifact: Loaded['artifact']): void {
    const area = artifact.snapshot.architectArea as ArchitectArea
    if (
      artifact.snapshot.lifecycle !== 'active' ||
      !canEditPrinciple(actor, area, artifact.snapshot.divisionCodes)
    )
      throw new DomainError('forbidden', '원칙 편집 권한 없음')
  }

  private async openRequestOf(version: Version): Promise<ReviewRequestRow> {
    const request = await this.principles.openRequest(version.id)
    if (!request) throw new DomainError('conflict', '열린 검토 요청이 없음')
    return request
  }

  private async openApproval(version: Version): Promise<ReviewRequestRow> {
    const request = await this.openRequestOf(version)
    if (request.kind !== 'approve') throw new DomainError('conflict', '승인 검토 요청이 아님')
    return request
  }

  private async activeReviewers(version: Version): Promise<string[]> {
    const request = await this.principles.openRequest(version.id)
    return request ? request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) : []
  }

  private async candidatesFor(artifact: Loaded['artifact'], version: Version, exclude?: readonly string[]) {
    const area = artifact.snapshot.architectArea as ArchitectArea
    const scope = scopeDivisions(parseBody(version.body).scope)
    const editors = (await this.principles.editors([version.id])).get(version.id) ?? []
    const excluded = new Set(exclude ?? [version.createdBy, ...editors])
    return (await this.architects.architects(area, scope)).filter((a) => !excluded.has(a.userId))
  }

  private async divisionsOf(artifact: Loaded['artifact'], userIds: readonly string[]) {
    const area = artifact.snapshot.architectArea as ArchitectArea
    const all = await this.architects.architects(area, ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB'])
    return new Map<string, DivisionCode[]>(
      all.filter((a) => userIds.includes(a.userId)).map((a) => [a.userId, a.divisionCodes]),
    )
  }

  private async validReviewers(
    artifact: Loaded['artifact'],
    version: Version,
    reviewerIds: readonly string[],
    exclude?: readonly string[],
  ): Promise<string[]> {
    const candidates = await this.candidatesFor(artifact, version, exclude)
    if (candidates.length === 0) throw new DomainError('no-reviewer', '검토할 수 있는 아키텍트가 없음')
    const unique = [...new Set(reviewerIds)]
    if (unique.length === 0 || unique.some((id) => !candidates.some((c) => c.userId === id)))
      throw new DomainError('validation', '검토자 오류', {
        errors: [{ field: 'reviewerIds', message: '검토 자격이 있는 아키텍트만 지정할 수 있습니다' }],
      })
    const scope = scopeDivisions(parseBody(version.body).scope)
    const map = new Map(candidates.map((c) => [c.userId, c.divisionCodes]))
    const missing = missingCoverage(
      scope,
      unique.map((userId) => ({ userId, decision: 'pending', removed: false })),
      map,
    )
    if (missing.length > 0)
      throw new DomainError('validation', '부문 검토자 부족', {
        errors: [{ field: 'reviewerIds', message: `${missing.join(', ')} 부문 검토자가 필요합니다` }],
      })
    return unique
  }

  private assignReview(
    userId: string,
    code: string,
    versionNo: number,
    artifactId: string,
    kind = PRINCIPLE_REVIEW,
  ): Promise<unknown> {
    const deprecation = kind === PRINCIPLE_DEPRECATION_REVIEW
    return this.inbox.assign({
      assigneeId: userId,
      kind,
      sourceArtifactId: artifactId,
      reason: deprecation ? '원칙 폐기 검토 요청' : '원칙 검토 요청',
      title: `${formatCitation(code, versionNo)} ${deprecation ? '폐기' : ''} 검토를 요청받았습니다`.replace(
        '  ',
        ' ',
      ),
      link: link(code),
    })
  }
}
