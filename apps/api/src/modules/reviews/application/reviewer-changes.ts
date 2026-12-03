import { Inject, Injectable } from '@nestjs/common'
import type { ArtifactType, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, formatCitation } from '../../artifacts/index.js'
import { checkRemovable, missingCoverage } from '../domain/review.js'
import { currentStage } from '../domain/stages.js'
import { activeReviewerIds, isStaged, stagedStateOf, stateOf } from './request-state.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from './review.repository.js'
import { ReviewDecisions } from './review-decisions.js'
import type { ReviewProfile } from './review-profile.js'
import { reviewKind, ReviewSupport, type Target, turnKind } from './review-support.js'
import { canHoldStage, ReviewerCandidates, stageReviewerInvalid } from './reviewer-candidates.js'

function requireUnstaged(request: ReviewRequestRow): void {
  if (isStaged(request)) throw new DomainError('conflict', '단계 결재는 결재자 재지정만 할 수 있음')
}

@Injectable()
export class ReviewerChanges {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
    @Inject(ReviewerCandidates) private readonly candidates: ReviewerCandidates,
    @Inject(ReviewDecisions) private readonly decisions: ReviewDecisions,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  addReviewers(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userIds: readonly string[],
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
      await this.support.requireEditor(profile, actor, artifact)
      const request = await this.support.openRequestOf(version)
      requireUnstaged(request)
      const active = activeReviewerIds(request)
      const fresh = userIds.filter((id) => !active.includes(id))
      await this.candidates.validReviewers(profile, artifact, version, [...active, ...fresh])
      await this.reviews.addReviewers(request.id, fresh, actor.userId)
      await this.kernel.setParticipants(actor, code, versionNo, await this.support.activeReviewers(version))
      const target: Target = { profile, code, versionNo, artifactId: artifact.snapshot.id }
      for (const userId of fresh)
        await this.support.assignReview(target, userId, request.kind === 'deprecate')
      await this.support.completeFor([profile.kinds.reviewerNeeded], artifact.snapshot.id)
      for (const userId of fresh)
        await this.recordChange(profile, 'reviewer_added', code, versionNo, { userId })
    })
  }

  removeReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userId: string,
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
      await this.support.requireEditor(profile, actor, artifact)
      const request = await this.support.openRequestOf(version)
      requireUnstaged(request)
      const reviewer = stateOf(request).find((r) => r.userId === userId && !r.removed)
      if (!reviewer) throw new DomainError('not-found', '검토자 없음')
      checkRemovable(reviewer)
      const remaining = stateOf(request).filter((r) => !r.removed && r.userId !== userId)
      const remainingIds = remaining.map((r) => r.userId)
      const divisions = await this.candidates.divisionsOf(profile, artifact, remainingIds)
      const missing = missingCoverage(profile.scopeOf(version.body), remaining, divisions)
      if (missing.length > 0 || remaining.length === 0)
        throw new DomainError('conflict', `빼면 ${missing.join(', ') || '검토자'} 부문 검토자가 없어짐`)
      if (request.kind === 'approve')
        await this.support.requireRequirements(profile, version, code, remainingIds)
      await this.reviews.removeReviewer(request.id, userId, new Date())
      await this.support.completeFor([reviewKind(profile, request)], artifact.snapshot.id, userId)
      await this.kernel.setParticipants(actor, code, versionNo, await this.support.activeReviewers(version))
      await this.recordChange(profile, 'reviewer_removed', code, versionNo, { userId, reason: 'requester' })
      await this.decisions.settle(type, actor, code, versionNo)
    })
  }

  /** 단계 결재자 재지정(ADR-0022): 차례가 오지 않은 단계, 또는 자격을 잃은 현재 단계 결재자만 */
  replaceStageReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    order: number,
    userId: string,
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
      await this.support.requireEditor(profile, actor, artifact)
      const request = await this.support.openRequestOf(version)
      if (!isStaged(request)) throw new DomainError('conflict', '단계 결재가 아님')
      const states = stagedStateOf(request)
      const holder = states.find((r) => r.stage === order && !r.removed)
      if (!holder || holder.decision !== 'pending')
        throw new DomainError('conflict', '이미 결정한 단계는 바꿀 수 없음')
      const line = await this.candidates.stageLine(profile, version, code, [request.requestedBy])
      const current = currentStage(states)
      if (current === order && canHoldStage(line, order, holder.userId))
        throw new DomainError('conflict', '차례가 온 결재자는 자격을 잃었을 때만 바꿀 수 있음')
      if (!canHoldStage(line, order, userId) || states.some((r) => !r.removed && r.userId === userId))
        throw stageReviewerInvalid(line, order)
      await this.reviews.replaceStageReviewer(
        request.id,
        holder.userId,
        userId,
        order,
        actor.userId,
        new Date(),
      )
      await this.support.completeFor([turnKind(profile)], artifact.snapshot.id, holder.userId)
      await this.support.completeFor([profile.kinds.reviewerNeeded], artifact.snapshot.id)
      await this.kernel.setParticipants(actor, code, versionNo, await this.support.activeReviewers(version))
      if (current === order)
        await this.support.assignStageTurn(
          { profile, code, versionNo, artifactId: artifact.snapshot.id },
          userId,
          order,
          line.length,
        )
      await this.recordChange(profile, 'reviewer_replaced', code, versionNo, {
        stage: order,
        from: holder.userId,
        to: userId,
      })
    })
  }

  private recordChange(
    profile: ReviewProfile,
    action: 'reviewer_added' | 'reviewer_removed' | 'reviewer_replaced',
    code: string,
    versionNo: number,
    detail: Record<string, unknown>,
  ): Promise<unknown> {
    return this.audit.record({
      action: `${profile.auditPrefix}.${action}`,
      targetType: 'artifact',
      targetId: code,
      after: { citation: formatCitation(code, versionNo), ...detail },
    })
  }
}
