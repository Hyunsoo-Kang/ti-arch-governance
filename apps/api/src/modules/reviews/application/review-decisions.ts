import { Inject, Injectable } from '@nestjs/common'
import { type ArtifactType, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, CommentsService, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { checkDecider, checkReason, outcomeOf } from '../domain/review.js'
import { checkTurn, isFinalStage } from '../domain/stages.js'
import { activeReviewerIds, isPendingReviewer, isStaged, stagedStateOf, stateOf } from './request-state.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from './review.repository.js'
import type { ReviewProfile } from './review-profile.js'
import {
  type Artifact,
  reviewKind,
  ReviewSupport,
  type Target,
  turnKind,
  type Version,
} from './review-support.js'
import { canHoldStage, ReviewerCandidates } from './reviewer-candidates.js'

export interface DecisionInput {
  decision: 'approve' | 'reject'
  comment?: string | undefined
  acknowledgeUnresolved?: boolean | undefined
  /** 단계 방식 마지막 단계 승인의 영역 입력(예: 리뷰 결과) */
  extra?: unknown
}

interface Turn {
  stage: number
  final: boolean
  total: number
}

interface Settlement {
  readonly target: Target
  readonly actor: Subject
  readonly artifact: Artifact
  readonly version: Version
  readonly request: ReviewRequestRow
  readonly editors: readonly string[]
}

@Injectable()
export class ReviewDecisions {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(CommentsService) private readonly comments: CommentsService,
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
    @Inject(ReviewerCandidates) private readonly candidates: ReviewerCandidates,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  decide(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    input: DecisionInput,
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
      const request = await this.support.openRequestOf(version)
      const turn = await this.checkDecider(profile, actor, version, code, request)
      const comment =
        input.decision === 'reject' ? checkReason(input.comment ?? '') : input.comment?.trim() || null
      if (input.decision === 'approve' && request.kind === 'approve' && !input.acknowledgeUnresolved)
        await this.requireResolvedComments(version)
      if (input.decision === 'approve' && turn?.final) await profile.checkFinal?.(version, code, input.extra)
      await this.reviews.decide(
        request.id,
        actor.userId,
        input.decision === 'approve' ? 'approved' : 'rejected',
        comment,
        new Date(),
      )
      await this.support.completeFor(
        [reviewKind(profile, request), turnKind(profile)],
        artifact.snapshot.id,
        actor.userId,
      )
      const target: Target = { profile, code, versionNo, artifactId: artifact.snapshot.id }
      if (turn && input.decision === 'approve' && !turn.final) await this.passTurn(target, request, turn)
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
    })
  }

  /** 남은 검토자 결정으로 요청을 닫을 수 있으면 닫고 커널 전이·후처리를 한다. */
  async settle(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    extra?: unknown,
  ): Promise<void> {
    const profile = this.support.profileOf(type)
    await this.support.inArea(type, async () => {
      const { artifact, version } = await this.support.loadUnchecked(profile, code, versionNo)
      const request = await this.reviews.openRequest(version.id)
      if (!request) return
      const outcome = outcomeOf(stateOf(request))
      if (outcome === 'pending') return
      await this.reviews.closeRequest(request.id, outcome, new Date())
      await this.support.completeFor([reviewKind(profile, request), turnKind(profile)], artifact.snapshot.id)
      const editors = (await this.support.editorsOf(version)) ?? [version.createdBy]
      const target: Target = { profile, code, versionNo, artifactId: artifact.snapshot.id }
      const settlement: Settlement = { target, actor, artifact, version, request, editors }
      if (request.kind === 'deprecate') {
        if (outcome === 'approved') await this.onDeprecationApproved(settlement)
        else await this.onDeprecationRejected(settlement)
        return
      }
      if (outcome === 'approved') await this.onApproved(settlement, extra)
      else await this.onRejected(settlement)
    })
  }

  private async checkDecider(
    profile: ReviewProfile,
    actor: Subject,
    version: Version,
    code: string,
    request: ReviewRequestRow,
  ): Promise<Turn | null> {
    const turn = isStaged(request)
      ? await this.checkStageTurn(profile, actor, version, code, request)
      : this.checkAssigned(actor, request)
    // 관리자는 자기가 쓰거나 고친 버전·자기 폐기 요청도 결정한다(2026-12-08 결정)
    if (hasRole(actor, 'admin')) return turn
    if (request.kind === 'deprecate') {
      if (actor.userId === request.requestedBy)
        throw new DomainError('forbidden', '폐기 요청자는 결정할 수 없음')
    } else {
      checkDecider(actor.userId, version.createdBy, (await this.support.editorsOf(version)) ?? [])
    }
    return turn
  }

  private async checkStageTurn(
    profile: ReviewProfile,
    actor: Subject,
    version: Version,
    code: string,
    request: ReviewRequestRow,
  ): Promise<Turn> {
    const states = stagedStateOf(request)
    const me = checkTurn(states, actor.userId)
    const line = await this.candidates.stageLine(profile, version, code, [request.requestedBy])
    if (!canHoldStage(line, me.stage, actor.userId))
      throw new DomainError(
        'stage-reviewer-ineligible',
        '결재 자격을 잃음 — 요청자가 결재자를 다시 지정해야 함',
      )
    return { stage: me.stage, final: isFinalStage(states, me.stage), total: line.length }
  }

  private checkAssigned(actor: Subject, request: ReviewRequestRow): null {
    if (!isPendingReviewer(request, actor.userId)) throw new DomainError('forbidden', '지정 검토자가 아님')
    return null
  }

  private async requireResolvedComments(version: Version): Promise<void> {
    const unresolved = await this.comments.unresolvedCount(version.id)
    if (unresolved > 0)
      throw new DomainError('unresolved-comments', `해결 안 된 댓글 ${unresolved}개`, {
        errors: [{ field: 'acknowledgeUnresolved', message: String(unresolved) }],
      })
  }

  private async passTurn(target: Target, request: ReviewRequestRow, turn: Turn): Promise<void> {
    const next = stagedStateOf(request).find((r) => !r.removed && r.stage === turn.stage + 1)
    if (next) await this.support.assignStageTurn(target, next.userId, next.stage, turn.total)
  }

  private async onApproved(
    { target, actor, artifact, version, request, editors }: Settlement,
    extra: unknown,
  ) {
    const { profile, code, versionNo } = target
    await profile.beforeApproved?.(version, code)
    await this.support.requireRequirements(profile, version, code, activeReviewerIds(request))
    const status = (await profile.approvedStatus?.(version, code)) ?? 'approved'
    await this.kernel.transition(actor, code, versionNo, status)
    await profile.afterApproved(
      actor,
      code,
      artifact.snapshot.id,
      await this.support.areaOf(profile, artifact),
      extra,
    )
    const verb = status === 'waived' ? '예외 승인' : '승인'
    for (const userId of new Set([...editors, request.requestedBy]))
      await this.inbox.notify({
        recipientId: userId,
        kind: profile.kinds.approved,
        title: `${formatCitation(code, versionNo)} ${profile.noun}이 ${verb}되었습니다`,
        link: profile.link(code),
      })
  }

  private async onRejected({ target, actor, request, editors }: Settlement): Promise<void> {
    const { profile, code, versionNo } = target
    const reasons = request.reviewers.flatMap((r) =>
      r.decision === 'rejected' && r.comment ? [r.comment] : [],
    )
    await this.kernel.transition(actor, code, versionNo, 'rejected', reasons.join(' / ') || null)
    for (const userId of new Set([...editors, request.requestedBy]))
      await this.inbox.assign({
        assigneeId: userId,
        kind: profile.kinds.rejected,
        sourceArtifactId: target.artifactId,
        reason: reasons.join(' / '),
        title: `${formatCitation(code, versionNo)} ${profile.noun}이 반려되었습니다: ${reasons[0] ?? ''}`,
        link: profile.link(code),
      })
  }

  private async onDeprecationApproved({ target, actor, request }: Settlement): Promise<void> {
    const { profile, code } = target
    const replacementCode = request.replacementArtifactId
      ? await this.reader.codeOf(request.replacementArtifactId)
      : null
    const { artifact } = await this.reader.unchecked(code)
    await this.support.deprecate(profile, actor, artifact, request.reason ?? '', replacementCode)
    await profile.afterDeprecated(artifact.snapshot.id, request.replacementArtifactId)
    await this.inbox.notify({
      recipientId: request.requestedBy,
      kind: profile.kinds.approved,
      title: `${code} ${profile.noun}이 폐기되었습니다`,
      link: profile.link(code),
    })
  }

  private async onDeprecationRejected({ target, request }: Settlement): Promise<void> {
    const { profile, code } = target
    await this.inbox.notify({
      recipientId: request.requestedBy,
      kind: profile.kinds.rejected,
      title: `${code} 폐기 요청이 반려되었습니다`,
      link: profile.link(code),
    })
  }
}
