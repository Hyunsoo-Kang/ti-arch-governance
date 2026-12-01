import { createHash } from 'node:crypto'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { ArchitectArea, ArtifactType, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, CommentsService, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { ArchitectDirectory, SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  checkDecider,
  checkReason,
  checkRemovable,
  missingCoverage,
  outcomeOf,
  type ReviewerState,
} from '../domain/review.js'
import { type ReviewerRequirement, unmetRequirements } from '../domain/reviewer-requirements.js'
import {
  type ApprovalStage,
  checkStageAssignment,
  checkTurn,
  currentStage,
  isFinalStage,
  type StagedReviewer,
} from '../domain/stages.js'
import { insideArea } from './area-context.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from './review.repository.js'
import { type ReviewProfile, ReviewProfiles } from './review-profile.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Artifact = Loaded['artifact']
type Version = Artifact['versions'][number]

const ALL_DIVISIONS: DivisionCode[] = ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB']
const stateOf = (request: ReviewRequestRow): ReviewerState[] =>
  request.reviewers.map((r) => ({ userId: r.userId, decision: r.decision, removed: r.removedAt !== null }))
const isStaged = (request: ReviewRequestRow): boolean => request.reviewers.some((r) => r.stage !== null)
const stagedStateOf = (request: ReviewRequestRow): StagedReviewer[] =>
  request.reviewers.flatMap((r) =>
    r.stage === null
      ? []
      : [{ userId: r.userId, stage: r.stage, decision: r.decision, removed: r.removedAt !== null }],
  )
const ALL_AREAS: ArchitectArea[] = ['AA', 'TA', 'DA']

/**
 * 지정 검토자 전원 승인 워크플로(ADR-0020). 영역 차이는 ReviewProfile로 받는다.
 * 모든 공개 명령은 영역 표지(insideArea) 안에서 커널을 호출한다.
 */
@Injectable()
export class ReviewWorkflow implements OnModuleInit {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(CommentsService) private readonly comments: CommentsService,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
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

  async candidates(type: ArtifactType, actor: Subject, code: string, versionNo: number) {
    const profile = this.profiles.get(type)
    const { artifact, version } = await this.load(profile, actor, code, versionNo)
    return this.candidatesFor(profile, artifact, version)
  }

  async request(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        if (!['draft', 'rejected'].includes(version.status) || version.approvedAt)
          throw new DomainError('conflict', '작성 중·반려 버전만 검토를 요청할 수 있음')
        if (ifMatch !== undefined && ifMatch !== `"${version.lock}"`)
          throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        if (await this.reviews.openRequest(version.id)) throw new DomainError('conflict', '이미 검토 중')
        await profile.checkReady(version, code)
        const reviewers = await this.validReviewers(profile, artifact, version, reviewerIds)
        await this.requireRequirements(profile, version, code, reviewers)

        await this.reviews.createRequest({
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
          kind: profile.kinds.rejected,
          sourceArtifactId: artifact.snapshot.id,
        })
        await this.inbox.completeWorkItems({
          kind: profile.kinds.reviewerNeeded,
          sourceArtifactId: artifact.snapshot.id,
        })
        for (const userId of reviewers)
          await this.assignReview(profile, userId, code, versionNo, artifact.snapshot.id, false)
        await this.audit.record({
          action: `${profile.auditPrefix}.review_requested`,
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

  /** 단계 방식 후보(ADR-0022): 단계마다 그 영역·부문 아키텍트 중 이 버전 작성자·편집자를 뺀 사람 */
  async stageCandidates(type: ArtifactType, actor: Subject, code: string, versionNo: number) {
    const profile = this.profiles.get(type)
    const { version } = await this.load(profile, actor, code, versionNo)
    return this.stageCandidatesFor(profile, version, code, [actor.userId])
  }

  /** 단계 방식 결재 요청(ADR-0022): 단계마다 1명, 1단계 결재자에게만 차례를 준다 */
  async requestStages(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    assignment: readonly { order: number; userId: string }[],
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        if (!['draft', 'rejected'].includes(version.status) || version.approvedAt)
          throw new DomainError('conflict', '작성 중·반려 버전만 결재를 요청할 수 있음')
        if (ifMatch !== undefined && ifMatch !== `"${version.lock}"`)
          throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        if (await this.reviews.openRequest(version.id)) throw new DomainError('conflict', '이미 결재 중')
        await profile.checkReady(version, code)
        const line = await this.stageCandidatesFor(profile, version, code, [actor.userId])
        checkStageAssignment(line, assignment)
        for (const a of assignment) {
          const stage = line.find((s) => s.order === a.order)
          if (!stage?.candidates.some((c) => c.userId === a.userId))
            throw new DomainError(
              'stage-reviewer-invalid',
              `${stage?.name ?? a.order} 단계를 맡을 수 없는 결재자`,
              {
                data: { stages: [a.order] },
              },
            )
        }
        const stages = [...assignment]
          .sort((a, b) => a.order - b.order)
          .map((a) => ({ userId: a.userId, stage: a.order }))
        await this.requireRequirements(
          profile,
          version,
          code,
          stages.map((s) => s.userId),
        )
        await this.reviews.createRequest({
          versionId: version.id,
          kind: 'approve',
          requestedBy: actor.userId,
          reason: null,
          replacementArtifactId: null,
          reviewerIds: stages.map((s) => s.userId),
          stages,
        })
        await this.kernel.transition(actor, code, versionNo, 'in_review')
        await this.kernel.setParticipants(
          actor,
          code,
          versionNo,
          stages.map((s) => s.userId),
        )
        for (const kind of [profile.kinds.rejected, profile.kinds.reviewerNeeded])
          await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
        const first = stages[0]
        if (first)
          await this.assignStageTurn(
            profile,
            first.userId,
            code,
            versionNo,
            artifact.snapshot.id,
            1,
            stages.length,
          )
        await this.audit.record({
          action: `${profile.auditPrefix}.review_requested`,
          targetType: 'artifact',
          targetId: code,
          after: {
            citation: formatCitation(code, versionNo),
            stages,
            bodyHash: createHash('sha256').update(JSON.stringify(version.body)).digest('hex'),
          },
        })
      }),
    )
  }

  /** 단계 결재자 재지정(ADR-0022): 차례가 오지 않은 단계, 또는 자격을 잃은 현재 단계 결재자만 */
  async replaceStageReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    order: number,
    userId: string,
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        const request = await this.openRequestOf(version)
        if (!isStaged(request)) throw new DomainError('conflict', '단계 결재가 아님')
        const states = stagedStateOf(request)
        const holder = states.find((r) => r.stage === order && !r.removed)
        if (!holder || holder.decision !== 'pending')
          throw new DomainError('conflict', '이미 결정한 단계는 바꿀 수 없음')
        const line = await this.stageCandidatesFor(profile, version, code, [request.requestedBy])
        const stage = line.find((s) => s.order === order)
        const holderEligible = stage?.candidates.some((c) => c.userId === holder.userId) ?? false
        const current = currentStage(states)
        if (current === order && holderEligible)
          throw new DomainError('conflict', '차례가 온 결재자는 자격을 잃었을 때만 바꿀 수 있음')
        if (
          !stage?.candidates.some((c) => c.userId === userId) ||
          states.some((r) => !r.removed && r.userId === userId)
        )
          throw new DomainError(
            'stage-reviewer-invalid',
            `${stage?.name ?? order} 단계를 맡을 수 없는 결재자`,
            {
              data: { stages: [order] },
            },
          )
        await this.reviews.replaceStageReviewer(
          request.id,
          holder.userId,
          userId,
          order,
          actor.userId,
          new Date(),
        )
        await this.inbox.completeWorkItems({
          kind: this.turnKind(profile),
          sourceArtifactId: artifact.snapshot.id,
          assigneeId: holder.userId,
        })
        await this.inbox.completeWorkItems({
          kind: profile.kinds.reviewerNeeded,
          sourceArtifactId: artifact.snapshot.id,
        })
        await this.kernel.setParticipants(actor, code, versionNo, await this.activeReviewers(version))
        if (current === order)
          await this.assignStageTurn(
            profile,
            userId,
            code,
            versionNo,
            artifact.snapshot.id,
            order,
            line.length,
          )
        await this.audit.record({
          action: `${profile.auditPrefix}.reviewer_replaced`,
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), stage: order, from: holder.userId, to: userId },
        })
      }),
    )
  }

  async requestDeprecation(
    type: ArtifactType,
    actor: Subject,
    code: string,
    input: { reason: string; replacementCode?: string | undefined; reviewerIds?: string[] | undefined },
  ): Promise<'requested' | 'deprecated'> {
    const profile = this.profiles.get(type)
    return insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== type) throw new DomainError('not-found', `${profile.noun} 없음`)
        await this.requireEditor(profile, actor, artifact)
        const reason = checkReason(input.reason)
        let replacementId: string | null = null
        if (input.replacementCode) {
          if (input.replacementCode === code) throw this.replacementError(profile)
          const target = await this.reader.visible(actor, input.replacementCode).catch(() => null)
          if (
            !target ||
            target.artifact.snapshot.type !== type ||
            target.artifact.snapshot.lifecycle !== 'active' ||
            !target.artifact.approved
          )
            throw this.replacementError(profile)
          replacementId = target.artifact.snapshot.id
        }
        await this.audit.record({
          action: `${profile.auditPrefix}.deprecation_requested`,
          targetType: 'artifact',
          targetId: code,
          after: { reason, replacementCode: input.replacementCode ?? null },
        })
        const approved = artifact.approved
        if (!approved) {
          await this.kernel.deprecate(actor, code, reason, input.replacementCode ?? null)
          await profile.afterDeprecated(artifact.snapshot.id, replacementId)
          return 'deprecated'
        }
        if (await this.reviews.openRequest(approved.id))
          throw new DomainError('conflict', '이미 폐기 검토 중')
        const reviewers = await this.validReviewers(profile, artifact, approved, input.reviewerIds ?? [], [
          actor.userId,
        ])
        await this.reviews.createRequest({
          versionId: approved.id,
          kind: 'deprecate',
          requestedBy: actor.userId,
          reason,
          replacementArtifactId: replacementId,
          reviewerIds: reviewers,
        })
        for (const userId of reviewers)
          await this.assignReview(profile, userId, code, approved.versionNo, artifact.snapshot.id, true)
        return 'requested'
      }),
    )
  }

  async withdraw(type: ArtifactType, actor: Subject, code: string, versionNo: number): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        const request = await this.openRequestOf(version)
        if (request.kind !== 'approve') throw new DomainError('conflict', '승인 검토 요청이 아님')
        await this.reviews.closeRequest(request.id, 'withdrawn', new Date())
        await this.kernel.transition(actor, code, versionNo, 'draft')
        for (const kind of new Set([profile.kinds.review, this.turnKind(profile)]))
          await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
        await this.audit.record({
          action: `${profile.auditPrefix}.review_withdrawn`,
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo) },
        })
      }),
    )
  }

  async addReviewers(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userIds: readonly string[],
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        const request = await this.openRequestOf(version)
        if (isStaged(request)) throw new DomainError('conflict', '단계 결재는 결재자 재지정만 할 수 있음')
        const fresh = userIds.filter((id) => !request.reviewers.some((r) => r.userId === id && !r.removedAt))
        await this.validReviewers(profile, artifact, version, [
          ...request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId),
          ...fresh,
        ])
        await this.reviews.addReviewers(request.id, fresh, actor.userId)
        await this.kernel.setParticipants(actor, code, versionNo, await this.activeReviewers(version))
        for (const userId of fresh)
          await this.assignReview(
            profile,
            userId,
            code,
            versionNo,
            artifact.snapshot.id,
            request.kind === 'deprecate',
          )
        await this.inbox.completeWorkItems({
          kind: profile.kinds.reviewerNeeded,
          sourceArtifactId: artifact.snapshot.id,
        })
        for (const userId of fresh)
          await this.audit.record({
            action: `${profile.auditPrefix}.reviewer_added`,
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo), userId },
          })
      }),
    )
  }

  async removeReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userId: string,
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        await this.requireEditor(profile, actor, artifact)
        const request = await this.openRequestOf(version)
        if (isStaged(request)) throw new DomainError('conflict', '단계 결재는 결재자 재지정만 할 수 있음')
        const reviewer = stateOf(request).find((r) => r.userId === userId && !r.removed)
        if (!reviewer) throw new DomainError('not-found', '검토자 없음')
        checkRemovable(reviewer)
        const remaining = stateOf(request).filter((r) => !r.removed && r.userId !== userId)
        const missing = missingCoverage(
          profile.scopeOf(version.body),
          remaining,
          await this.divisionsOf(
            profile,
            artifact,
            remaining.map((r) => r.userId),
          ),
        )
        if (missing.length > 0 || remaining.length === 0)
          throw new DomainError('conflict', `빼면 ${missing.join(', ') || '검토자'} 부문 검토자가 없어짐`)
        if (request.kind === 'approve')
          await this.requireRequirements(
            profile,
            version,
            code,
            remaining.map((r) => r.userId),
          )
        await this.reviews.removeReviewer(request.id, userId, new Date())
        await this.inbox.completeWorkItems({
          kind: this.reviewKind(profile, request),
          sourceArtifactId: artifact.snapshot.id,
          assigneeId: userId,
        })
        await this.kernel.setParticipants(actor, code, versionNo, await this.activeReviewers(version))
        await this.audit.record({
          action: `${profile.auditPrefix}.reviewer_removed`,
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), userId, reason: 'requester' },
        })
        await this.settle(type, actor, code, versionNo)
      }),
    )
  }

  async decide(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    input: {
      decision: 'approve' | 'reject'
      comment?: string | undefined
      acknowledgeUnresolved?: boolean | undefined
      /** 단계 방식 마지막 단계 승인의 영역 입력(예: 리뷰 결과) */
      extra?: unknown
    },
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.load(profile, actor, code, versionNo)
        const request = await this.openRequestOf(version)
        const staged = isStaged(request)
        let turn: { stage: number; final: boolean; total: number } | null = null
        if (staged) {
          const states = stagedStateOf(request)
          const me = checkTurn(states, actor.userId)
          const line = await this.stageCandidatesFor(profile, version, code, [request.requestedBy])
          if (!line.find((s) => s.order === me.stage)?.candidates.some((c) => c.userId === actor.userId))
            throw new DomainError(
              'stage-reviewer-ineligible',
              '결재 자격을 잃음 — 요청자가 결재자를 다시 지정해야 함',
            )
          turn = { stage: me.stage, final: isFinalStage(states, me.stage), total: line.length }
        } else {
          const me = request.reviewers.find((r) => r.userId === actor.userId && !r.removedAt)
          if (!me || me.decision !== 'pending') throw new DomainError('forbidden', '지정 검토자가 아님')
        }
        if (request.kind === 'deprecate') {
          if (actor.userId === request.requestedBy)
            throw new DomainError('forbidden', '폐기 요청자는 결정할 수 없음')
        } else {
          const editors = (await this.reviews.editors([version.id])).get(version.id) ?? []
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
        if (input.decision === 'approve' && turn?.final)
          await profile.checkFinal?.(version, code, input.extra)
        await this.reviews.decide(
          request.id,
          actor.userId,
          input.decision === 'approve' ? 'approved' : 'rejected',
          comment,
          new Date(),
        )
        for (const kind of new Set([this.reviewKind(profile, request), this.turnKind(profile)]))
          await this.inbox.completeWorkItems({
            kind,
            sourceArtifactId: artifact.snapshot.id,
            assigneeId: actor.userId,
          })
        if (turn && input.decision === 'approve' && !turn.final) {
          const next = stagedStateOf(request).find((r) => !r.removed && r.stage === turn.stage + 1)
          if (next)
            await this.assignStageTurn(
              profile,
              next.userId,
              code,
              versionNo,
              artifact.snapshot.id,
              next.stage,
              turn.total,
            )
        }
        await this.audit.record({
          action: `${profile.auditPrefix}.review_decided`,
          targetType: 'artifact',
          targetId: code,
          after: {
            citation: formatCitation(code, versionNo),
            kind: request.kind,
            decision: input.decision,
            comment,
            ...(turn ? { stage: turn.stage, extra: turn.final ? (input.extra ?? null) : null } : {}),
          },
        })
        await this.settle(type, actor, code, versionNo, input.extra)
      }),
    )
  }

  /** 남은 검토자 결정으로 요청을 닫을 수 있으면 닫고 커널 전이·후처리를 한다. */
  async settle(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    extra?: unknown,
  ): Promise<void> {
    const profile = this.profiles.get(type)
    await insideArea(type, async () => {
      const { artifact, version } = await this.load(profile, actor, code, versionNo, true)
      const request = await this.reviews.openRequest(version.id)
      if (!request) return
      const outcome = outcomeOf(stateOf(request))
      if (outcome === 'pending') return
      const now = new Date()
      await this.reviews.closeRequest(request.id, outcome, now)
      for (const kind of new Set([this.reviewKind(profile, request), this.turnKind(profile)]))
        await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
      const editors = (await this.reviews.editors([version.id])).get(version.id) ?? [version.createdBy]
      if (request.kind === 'deprecate') {
        if (outcome === 'approved') await this.onDeprecationApproved(profile, actor, code, request)
        else
          await this.inbox.notify({
            recipientId: request.requestedBy,
            kind: profile.kinds.rejected,
            title: `${code} 폐기 요청이 반려되었습니다`,
            link: profile.link(code),
          })
        return
      }
      if (outcome === 'approved') {
        await profile.beforeApproved?.(version, code)
        await this.requireRequirements(
          profile,
          version,
          code,
          request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId),
        )
        const status = (await profile.approvedStatus?.(version, code)) ?? 'approved'
        await this.kernel.transition(actor, code, versionNo, status)
        await profile.afterApproved(
          actor,
          code,
          artifact.snapshot.id,
          await this.areaOf(profile, artifact),
          extra,
        )
        for (const userId of new Set([...editors, request.requestedBy]))
          await this.inbox.notify({
            recipientId: userId,
            kind: profile.kinds.approved,
            title: `${formatCitation(code, versionNo)} ${profile.noun}이 ${status === 'waived' ? '예외 승인' : '승인'}되었습니다`,
            link: profile.link(code),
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
          kind: profile.kinds.rejected,
          sourceArtifactId: artifact.snapshot.id,
          reason: reasons.join(' / '),
          title: `${formatCitation(code, versionNo)} ${profile.noun}이 반려되었습니다: ${reasons[0] ?? ''}`,
          link: profile.link(code),
        })
    })
  }

  private async onDeprecationApproved(
    profile: ReviewProfile,
    actor: Subject,
    code: string,
    request: ReviewRequestRow,
  ): Promise<void> {
    const replacementCode = request.replacementArtifactId
      ? await this.reader.codeOf(request.replacementArtifactId)
      : null
    await this.kernel.deprecate(actor, code, request.reason ?? '', replacementCode)
    const { artifact } = await this.reader.unchecked(code)
    await profile.afterDeprecated(artifact.snapshot.id, request.replacementArtifactId)
    await this.inbox.notify({
      recipientId: request.requestedBy,
      kind: profile.kinds.approved,
      title: `${code} ${profile.noun}이 폐기되었습니다`,
      link: profile.link(code),
    })
  }

  private replacementError(profile: ReviewProfile): DomainError {
    return new DomainError('validation', `대체 ${profile.noun} 오류`, {
      errors: [
        {
          field: 'replacementCode',
          message: `승인된 다른 ${profile.noun}만 대체 ${profile.noun}으로 지정할 수 있습니다`,
        },
      ],
    })
  }

  private async onReviewerLost(userId: string): Promise<void> {
    for (const request of await this.reviews.openRequestsWithReviewer(userId)) {
      const located = await this.reader.locate(request.versionId)
      if (!located) continue
      const { code, versionNo } = located
      const { artifact, versions } = await this.reader.unchecked(code)
      const version = versions.find((v) => v.versionNo === versionNo)
      if (!version) continue
      const profile = this.profiles.get(artifact.snapshot.type)
      if (isStaged(request)) {
        // 단계 방식은 결재자를 빼지 않고 요청자에게 재지정을 맡긴다(ADR-0022)
        const line = await this.stageCandidatesFor(profile, version, code, [request.requestedBy])
        const mine = stagedStateOf(request).find((r) => r.userId === userId && !r.removed)
        if (mine && !line.find((s) => s.order === mine.stage)?.candidates.some((c) => c.userId === userId))
          await this.inbox.assign({
            assigneeId: request.requestedBy,
            kind: profile.kinds.reviewerNeeded,
            sourceArtifactId: artifact.snapshot.id,
            reason: '결재자가 자격을 잃었습니다',
            title: `${formatCitation(code, versionNo)} ${mine.stage}단계 결재자를 다시 지정해 주세요`,
            link: profile.link(code),
          })
        continue
      }
      const area = await this.areaOf(profile, artifact)
      const scope = profile.scopeOf(version.body)
      const still = await this.architects.architects(area, scope)
      const requirements = (await profile.reviewerRequirements?.(version, code)) ?? []
      const members = await this.requirementMembers(requirements)
      const keeps = [...members.values()].some((set) => set.has(userId))
      if (still.some((a) => a.userId === userId) || keeps) continue
      await insideArea(profile.type, async () => {
        await this.reviews.removeReviewer(request.id, userId, new Date())
        await this.inbox.completeWorkItems({
          kind: this.reviewKind(profile, request),
          sourceArtifactId: artifact.snapshot.id,
          assigneeId: userId,
        })
        await this.audit.record({
          action: `${profile.auditPrefix}.reviewer_removed`,
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), userId, reason: 'lost-eligibility' },
        })
        const refreshed = await this.reviews.openRequest(request.versionId)
        const remaining = refreshed ? stateOf(refreshed).filter((r) => !r.removed) : []
        const map = new Map(still.map((a) => [a.userId, a.divisionCodes]))
        const unmet = unmetRequirements(
          requirements,
          remaining.map((r) => r.userId),
          members,
        )
        if (remaining.length === 0 || missingCoverage(scope, remaining, map).length > 0 || unmet.length > 0) {
          await this.inbox.assign({
            assigneeId: request.requestedBy,
            kind: profile.kinds.reviewerNeeded,
            sourceArtifactId: artifact.snapshot.id,
            reason: '검토자가 자격을 잃었습니다',
            title: `${formatCitation(code, versionNo)} 검토자를 다시 지정해 주세요`,
            link: profile.link(code),
          })
          return
        }
        const lastApprover = [...(refreshed?.reviewers ?? [])]
          .filter((r) => r.decision === 'approved' && r.decidedAt)
          .sort((a, b) => (b.decidedAt?.getTime() ?? 0) - (a.decidedAt?.getTime() ?? 0))[0]
        const actor = lastApprover ? await this.subjects.load(lastApprover.userId) : null
        if (actor) await this.settle(profile.type, actor, code, versionNo)
      })
    }
  }

  private async load(
    profile: ReviewProfile,
    actor: Subject,
    code: string,
    versionNo: number,
    system = false,
  ) {
    const { artifact, versions } = system
      ? await this.reader.unchecked(code)
      : await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== profile.type) throw new DomainError('not-found', `${profile.noun} 없음`)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  private async areaOf(profile: ReviewProfile, artifact: Artifact): Promise<ArchitectArea> {
    return profile.areaOf
      ? profile.areaOf(artifact.snapshot.id)
      : (artifact.snapshot.architectArea as ArchitectArea)
  }

  /** 요건마다 그 요건을 채우는(영역·부문 아키텍트) 사용자 */
  private async requirementMembers(
    requirements: readonly ReviewerRequirement[],
  ): Promise<Map<string, Set<string>>> {
    const members = new Map<string, Set<string>>()
    for (const r of requirements)
      members.set(
        r.key,
        new Set((await this.architects.architects(r.area, r.divisions)).map((a) => a.userId)),
      )
    return members
  }

  private async requireRequirements(
    profile: ReviewProfile,
    version: Version,
    code: string,
    reviewerIds: readonly string[],
  ): Promise<void> {
    const requirements = (await profile.reviewerRequirements?.(version, code)) ?? []
    if (requirements.length === 0) return
    const unmet = unmetRequirements(requirements, reviewerIds, await this.requirementMembers(requirements))
    if (unmet.length > 0)
      throw new DomainError(
        'reviewer-requirement',
        `검토자 요건 부족: ${unmet.map((r) => r.label).join(', ')}`,
        {
          data: { requirements: unmet.map((r) => ({ key: r.key, label: r.label })) },
        },
      )
  }

  private async requireEditor(profile: ReviewProfile, actor: Subject, artifact: Artifact): Promise<void> {
    const area = await this.areaOf(profile, artifact)
    if (
      artifact.snapshot.lifecycle !== 'active' ||
      !profile.canEdit(actor, area, artifact.snapshot.divisionCodes)
    )
      throw new DomainError('forbidden', `${profile.noun} 편집 권한 없음`)
  }

  private reviewKind(profile: ReviewProfile, request: ReviewRequestRow): string {
    return request.kind === 'approve' ? profile.kinds.review : profile.kinds.deprecationReview
  }

  private async openRequestOf(version: Version): Promise<ReviewRequestRow> {
    const request = await this.reviews.openRequest(version.id)
    if (!request) throw new DomainError('conflict', '열린 검토 요청이 없음')
    return request
  }

  private async activeReviewers(version: Version): Promise<string[]> {
    const request = await this.reviews.openRequest(version.id)
    return request ? request.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) : []
  }

  private async candidatesFor(
    profile: ReviewProfile,
    artifact: Artifact,
    version: Version,
    exclude?: readonly string[],
  ) {
    const area = await this.areaOf(profile, artifact)
    const scope = profile.scopeOf(version.body)
    const editors = (await this.reviews.editors([version.id])).get(version.id) ?? []
    const code = artifact.snapshot.code
    const others = (await profile.excludedReviewers?.(version, code)) ?? []
    const excluded = new Set([...(exclude ?? [version.createdBy, ...editors]), ...others])
    const requirements = (await profile.reviewerRequirements?.(version, code)) ?? []
    // 요건을 채우는 다른 영역 아키텍트도 후보가 된다(예: TA 기준선과 어긋난 AA 결정)
    const members = await Promise.all(
      requirements.map((r) => this.architects.architects(r.area, r.divisions)),
    )
    const extra = members.flat()
    const all = new Map<string, Awaited<ReturnType<ArchitectDirectory['architects']>>[number]>()
    for (const a of [...(await this.architects.architects(area, scope)), ...extra])
      if (!all.has(a.userId)) all.set(a.userId, a)
    // 후보마다 채우는 검토자 요건(라벨). 화면이 요건 충족을 표시한다
    return [...all.values()]
      .filter((a) => !excluded.has(a.userId))
      .map((a) => ({
        ...a,
        meets: requirements
          .filter((_, i) => members[i]?.some((m) => m.userId === a.userId))
          .map((r) => r.label),
      }))
  }

  private async divisionsOf(profile: ReviewProfile, artifact: Artifact, userIds: readonly string[]) {
    const area = await this.areaOf(profile, artifact)
    const all = await this.architects.architects(area, ALL_DIVISIONS)
    return new Map<string, DivisionCode[]>(
      all.filter((a) => userIds.includes(a.userId)).map((a) => [a.userId, a.divisionCodes]),
    )
  }

  private async validReviewers(
    profile: ReviewProfile,
    artifact: Artifact,
    version: Version,
    reviewerIds: readonly string[],
    exclude?: readonly string[],
  ): Promise<string[]> {
    const candidates = await this.candidatesFor(profile, artifact, version, exclude)
    if (candidates.length === 0) throw new DomainError('no-reviewer', '검토할 수 있는 아키텍트가 없음')
    const unique = [...new Set(reviewerIds)]
    if (unique.length === 0 || unique.some((id) => !candidates.some((c) => c.userId === id)))
      throw new DomainError('validation', '검토자 오류', {
        errors: [{ field: 'reviewerIds', message: '검토 자격이 있는 아키텍트만 지정할 수 있습니다' }],
      })
    // 부문 덮개는 검토 영역 아키텍트만 센다(요건으로 들어온 다른 영역 검토자는 제외)
    const map = await this.divisionsOf(profile, artifact, unique)
    const missing = missingCoverage(
      profile.scopeOf(version.body),
      unique.map((userId) => ({ userId, decision: 'pending', removed: false })),
      map,
    )
    if (missing.length > 0)
      throw new DomainError('validation', '부문 검토자 부족', {
        errors: [{ field: 'reviewerIds', message: `${missing.join(', ')} 부문 검토자가 필요합니다` }],
      })
    return unique
  }

  private turnKind(profile: ReviewProfile): string {
    return profile.kinds.stageTurn ?? profile.kinds.review
  }

  private async stageCandidatesFor(
    profile: ReviewProfile,
    version: Version,
    code: string,
    exclude: readonly string[],
  ): Promise<(ApprovalStage & { candidates: Awaited<ReturnType<ArchitectDirectory['architects']>> })[]> {
    if (!profile.approvalStages) throw new DomainError('conflict', '단계 결재를 쓰지 않는 산출물')
    const { stages, divisions } = await profile.approvalStages(version, code)
    const editors = (await this.reviews.editors([version.id])).get(version.id) ?? []
    const others = (await profile.excludedReviewers?.(version, code)) ?? []
    const excluded = new Set([version.createdBy, ...editors, ...others, ...exclude])
    return Promise.all(
      stages.map(async (stage) => {
        const found = new Map<string, Awaited<ReturnType<ArchitectDirectory['architects']>>[number]>()
        for (const area of stage.area ? [stage.area] : ALL_AREAS)
          for (const a of await this.architects.architects(area, divisions))
            if (!found.has(a.userId)) found.set(a.userId, a)
        return { ...stage, candidates: [...found.values()].filter((a) => !excluded.has(a.userId)) }
      }),
    )
  }

  private assignStageTurn(
    profile: ReviewProfile,
    userId: string,
    code: string,
    versionNo: number,
    artifactId: string,
    stage: number,
    total: number,
  ): Promise<unknown> {
    return this.inbox.assign({
      assigneeId: userId,
      kind: this.turnKind(profile),
      sourceArtifactId: artifactId,
      reason: `${profile.noun} 결재 차례 (${stage}/${total} 단계)`,
      title: `${formatCitation(code, versionNo)} 결재 차례입니다 (${stage}/${total} 단계)`,
      link: profile.link(code),
    })
  }

  private assignReview(
    profile: ReviewProfile,
    userId: string,
    code: string,
    versionNo: number,
    artifactId: string,
    deprecation: boolean,
  ): Promise<unknown> {
    return this.inbox.assign({
      assigneeId: userId,
      kind: deprecation ? profile.kinds.deprecationReview : profile.kinds.review,
      sourceArtifactId: artifactId,
      reason: deprecation ? `${profile.noun} 폐기 검토 요청` : `${profile.noun} 검토 요청`,
      title: `${formatCitation(code, versionNo)} ${deprecation ? '폐기 ' : ''}검토를 요청받았습니다`,
      link: profile.link(code),
    })
  }
}
