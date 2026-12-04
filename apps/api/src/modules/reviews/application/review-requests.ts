import { Inject, Injectable } from '@nestjs/common'
import type { ArtifactType, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, formatCitation, isEditableVersion } from '../../artifacts/index.js'
import { checkReason } from '../domain/review.js'
import { checkStageAssignment } from '../domain/stages.js'
import { bodyHash } from './request-state.js'
import { REVIEW_REPOSITORY, type ReviewRepository } from './review.repository.js'
import type { ReviewProfile } from './review-profile.js'
import { type Artifact, ReviewSupport, type Target, turnKind, type Version } from './review-support.js'
import { canHoldStage, ReviewerCandidates, stageReviewerInvalid } from './reviewer-candidates.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

type RequestWord = '검토' | '결재'

export interface DeprecationInput {
  reason: string
  replacementCode?: string | undefined
  reviewerIds?: string[] | undefined
}

@Injectable()
export class ReviewRequests {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
    @Inject(ReviewerCandidates) private readonly candidates: ReviewerCandidates,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  request(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.loadRequestable(
        profile,
        actor,
        code,
        versionNo,
        ifMatch,
        '검토',
      )
      const reviewers = await this.candidates.validReviewers(profile, artifact, version, reviewerIds)
      await this.support.requireRequirements(profile, version, code, reviewers)
      await this.reviews.createRequest({ ...this.approveRequest(version, actor), reviewerIds: reviewers })
      const target = this.openReview(profile, artifact, code, versionNo)
      await this.startReview(actor, target, reviewers)
      for (const userId of reviewers) await this.support.assignReview(target, userId, false)
      await this.recordRequested(profile, code, versionNo, { reviewerIds: reviewers }, version)
    })
  }

  /** 단계 방식 결재 요청(ADR-0022): 단계마다 1명, 1단계 결재자에게만 차례를 준다 */
  requestStages(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    assignment: readonly { order: number; userId: string }[],
  ): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.loadRequestable(
        profile,
        actor,
        code,
        versionNo,
        ifMatch,
        '결재',
      )
      const line = await this.candidates.stageLine(profile, version, code, [actor.userId])
      checkStageAssignment(line, assignment)
      for (const a of assignment)
        if (!canHoldStage(line, a.order, a.userId)) throw stageReviewerInvalid(line, a.order)
      const stages = [...assignment]
        .sort((a, b) => a.order - b.order)
        .map((a) => ({ userId: a.userId, stage: a.order }))
      const reviewerIds = stages.map((s) => s.userId)
      await this.support.requireRequirements(profile, version, code, reviewerIds)
      await this.reviews.createRequest({ ...this.approveRequest(version, actor), reviewerIds, stages })
      const target = this.openReview(profile, artifact, code, versionNo)
      await this.startReview(actor, target, reviewerIds)
      const first = stages[0]
      if (first) await this.support.assignStageTurn(target, first.userId, 1, stages.length)
      await this.recordRequested(profile, code, versionNo, { stages }, version)
    })
  }

  withdraw(type: ArtifactType, actor: Subject, code: string, versionNo: number): Promise<void> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
      await this.support.requireEditor(profile, actor, artifact)
      const request = await this.support.openRequestOf(version)
      if (request.kind !== 'approve') throw new DomainError('conflict', '승인 검토 요청이 아님')
      await this.reviews.closeRequest(request.id, 'withdrawn', new Date())
      await this.kernel.transition(actor, code, versionNo, 'draft')
      await this.support.completeFor([profile.kinds.review, turnKind(profile)], artifact.snapshot.id)
      await this.audit.record({
        action: `${profile.auditPrefix}.review_withdrawn`,
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo) },
      })
    })
  }

  requestDeprecation(
    type: ArtifactType,
    actor: Subject,
    code: string,
    input: DeprecationInput,
  ): Promise<'requested' | 'deprecated'> {
    return this.support.inTransaction(type, async (profile) => {
      const { artifact } = await this.reader.visible(actor, code)
      if (artifact.snapshot.type !== type) throw new DomainError('not-found', `${profile.noun} 없음`)
      await this.support.requireEditor(profile, actor, artifact)
      const reason = checkReason(input.reason)
      const replacementId = await this.replacementOf(profile, actor, code, input.replacementCode)
      await this.audit.record({
        action: `${profile.auditPrefix}.deprecation_requested`,
        targetType: 'artifact',
        targetId: code,
        after: { reason, replacementCode: input.replacementCode ?? null },
      })
      const approved = artifact.approved
      if (!approved) {
        await this.support.deprecate(profile, actor, artifact, reason, input.replacementCode ?? null)
        await profile.afterDeprecated(artifact.snapshot.id, replacementId)
        return 'deprecated'
      }
      if (await this.reviews.openRequest(approved.id)) throw new DomainError('conflict', '이미 폐기 검토 중')
      const reviewers = await this.candidates.validReviewers(
        profile,
        artifact,
        approved,
        input.reviewerIds ?? [],
        [actor.userId],
      )
      await this.reviews.createRequest({
        versionId: approved.id,
        kind: 'deprecate',
        requestedBy: actor.userId,
        reason,
        replacementArtifactId: replacementId,
        reviewerIds: reviewers,
      })
      const target = this.openReview(profile, artifact, code, approved.versionNo)
      for (const userId of reviewers) await this.support.assignReview(target, userId, true)
      return 'requested'
    })
  }

  private async loadRequestable(
    profile: ReviewProfile,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    word: RequestWord,
  ) {
    const loaded = await this.support.load(profile, actor, code, versionNo)
    await this.support.requireEditor(profile, actor, loaded.artifact)
    const { version } = loaded
    if (!isEditableVersion(version))
      throw new DomainError('conflict', `작성 중·반려 버전만 ${word}를 요청할 수 있음`)
    if (ifMatch !== undefined && ifMatch !== `"${version.lock}"`)
      throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
    if (await this.reviews.openRequest(version.id)) throw new DomainError('conflict', `이미 ${word} 중`)
    await profile.checkReady(version, code)
    return loaded
  }

  private approveRequest(version: Version, actor: Subject) {
    return {
      versionId: version.id,
      kind: 'approve' as const,
      requestedBy: actor.userId,
      reason: null,
      replacementArtifactId: null,
    }
  }

  private openReview(profile: ReviewProfile, artifact: Artifact, code: string, versionNo: number): Target {
    return { profile, code, versionNo, artifactId: artifact.snapshot.id }
  }

  private async startReview(actor: Subject, target: Target, reviewerIds: readonly string[]): Promise<void> {
    const { profile, code, versionNo } = target
    await this.kernel.transition(actor, code, versionNo, 'in_review')
    await this.kernel.setParticipants(actor, code, versionNo, reviewerIds)
    await this.support.completeFor([profile.kinds.rejected, profile.kinds.reviewerNeeded], target.artifactId)
  }

  private recordRequested(
    profile: ReviewProfile,
    code: string,
    versionNo: number,
    reviewers: { reviewerIds: readonly string[] } | { stages: readonly { userId: string; stage: number }[] },
    version: Version,
  ): Promise<unknown> {
    return this.audit.record({
      action: `${profile.auditPrefix}.review_requested`,
      targetType: 'artifact',
      targetId: code,
      after: { citation: formatCitation(code, versionNo), ...reviewers, bodyHash: bodyHash(version.body) },
    })
  }

  private async replacementOf(
    profile: ReviewProfile,
    actor: Subject,
    code: string,
    replacementCode: string | undefined,
  ): Promise<string | null> {
    if (!replacementCode) return null
    if (replacementCode === code) throw replacementError(profile)
    const target = await orNullIfMissing(this.reader.visible(actor, replacementCode))
    if (
      !target ||
      target.artifact.snapshot.type !== profile.type ||
      target.artifact.snapshot.lifecycle !== 'active' ||
      !target.artifact.approved
    )
      throw replacementError(profile)
    return target.artifact.snapshot.id
  }
}

function replacementError(profile: ReviewProfile): DomainError {
  return new DomainError('validation', `대체 ${profile.noun} 오류`, {
    errors: [
      {
        field: 'replacementCode',
        message: `승인된 다른 ${profile.noun}만 대체 ${profile.noun}으로 지정할 수 있습니다`,
      },
    ],
  })
}
