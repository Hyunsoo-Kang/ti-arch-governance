import { Inject, Injectable } from '@nestjs/common'
import type { ArtifactType, Subject } from '../../../shared/authz/index.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { type DecisionInput, ReviewDecisions } from './review-decisions.js'
import { type DeprecationInput, ReviewRequests } from './review-requests.js'
import { ReviewSupport } from './review-support.js'
import { ReviewerCandidates } from './reviewer-candidates.js'
import { ReviewerChanges } from './reviewer-changes.js'

/** 지정 검토자 전원 승인 워크플로(ADR-0020). 영역 차이는 ReviewProfile로 받는다. */
@Injectable()
export class ReviewWorkflow {
  constructor(
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ReviewerCandidates) private readonly reviewerCandidates: ReviewerCandidates,
    @Inject(ReviewRequests) private readonly requests: ReviewRequests,
    @Inject(ReviewerChanges) private readonly changes: ReviewerChanges,
    @Inject(ReviewDecisions) private readonly decisions: ReviewDecisions,
  ) {}

  async candidates(type: ArtifactType, actor: Subject, code: string, versionNo: number) {
    const profile = this.support.profileOf(type)
    const { artifact, version } = await this.support.load(profile, actor, code, versionNo)
    return this.reviewerCandidates.candidatesFor(profile, artifact, version)
  }

  request(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ): Promise<void> {
    return this.requests.request(type, actor, code, versionNo, ifMatch, reviewerIds)
  }

  /** 단계 방식 후보(ADR-0022): 단계마다 그 영역·부문 아키텍트 중 이 버전 작성자·편집자를 뺀 사람 */
  async stageCandidates(type: ArtifactType, actor: Subject, code: string, versionNo: number) {
    const profile = this.support.profileOf(type)
    const { version } = await this.support.load(profile, actor, code, versionNo)
    return this.reviewerCandidates.stageLine(profile, version, code, [actor.userId])
  }

  requestStages(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    assignment: readonly { order: number; userId: string }[],
  ): Promise<void> {
    return this.requests.requestStages(type, actor, code, versionNo, ifMatch, assignment)
  }

  replaceStageReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    order: number,
    userId: string,
  ): Promise<void> {
    return this.changes.replaceStageReviewer(type, actor, code, versionNo, order, userId)
  }

  requestDeprecation(
    type: ArtifactType,
    actor: Subject,
    code: string,
    input: DeprecationInput,
  ): Promise<'requested' | 'deprecated'> {
    return this.requests.requestDeprecation(type, actor, code, input)
  }

  /** 다른 흐름이 폐기를 일으킬 때(ADR 대체 등) — 열린 검토 요청 정리까지 같은 경로로 */
  async deprecate(
    type: ArtifactType,
    actor: Subject,
    code: string,
    reason: string,
    replacementCode: string | null,
  ): Promise<void> {
    const { artifact } = await this.reader.unchecked(code)
    await this.support.deprecate(this.support.profileOf(type), actor, artifact, reason, replacementCode)
  }

  withdraw(type: ArtifactType, actor: Subject, code: string, versionNo: number): Promise<void> {
    return this.requests.withdraw(type, actor, code, versionNo)
  }

  addReviewers(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userIds: readonly string[],
  ): Promise<void> {
    return this.changes.addReviewers(type, actor, code, versionNo, userIds)
  }

  removeReviewer(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    userId: string,
  ): Promise<void> {
    return this.changes.removeReviewer(type, actor, code, versionNo, userId)
  }

  decide(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    input: DecisionInput,
  ): Promise<void> {
    return this.decisions.decide(type, actor, code, versionNo, input)
  }

  settle(
    type: ArtifactType,
    actor: Subject,
    code: string,
    versionNo: number,
    extra?: unknown,
  ): Promise<void> {
    return this.decisions.settle(type, actor, code, versionNo, extra)
  }
}
