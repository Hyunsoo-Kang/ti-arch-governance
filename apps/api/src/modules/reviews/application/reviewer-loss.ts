import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { ArchitectDirectory, SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { missingCoverage } from '../domain/review.js'
import { unmetRequirements } from '../domain/reviewer-requirements.js'
import { isStaged, stagedStateOf, stateOf } from './request-state.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from './review.repository.js'
import { ReviewDecisions } from './review-decisions.js'
import { type Artifact, reviewKind, ReviewSupport, type Target, type Version } from './review-support.js'
import { canHoldStage, ReviewerCandidates } from './reviewer-candidates.js'

interface Affected {
  readonly target: Target
  readonly artifact: Artifact
  readonly version: Version
  readonly request: ReviewRequestRow
}

/** 역할 회수·비활성화로 검토 자격을 잃은 검토자를 열린 요청에서 정리한다. */
@Injectable()
export class ReviewerLoss implements OnModuleInit {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
    @Inject(ReviewerCandidates) private readonly candidates: ReviewerCandidates,
    @Inject(ReviewDecisions) private readonly decisions: ReviewDecisions,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
  ) {}

  onModuleInit(): void {
    this.events.on('user.role_revoked', ({ userId }) => this.onReviewerLost(userId))
    this.events.on('user.deactivated', ({ userId }) => this.onReviewerLost(userId))
  }

  private async onReviewerLost(userId: string): Promise<void> {
    for (const request of await this.reviews.openRequestsWithReviewer(userId)) {
      const affected = await this.affected(request)
      if (!affected) continue
      // 단계 방식은 결재자를 빼지 않고 요청자에게 재지정을 맡긴다(ADR-0022)
      if (isStaged(request)) await this.askStageReassignment(affected, userId)
      else await this.dropReviewer(affected, userId)
    }
  }

  private async affected(request: ReviewRequestRow): Promise<Affected | null> {
    const located = await this.reader.locate(request.versionId)
    if (!located) return null
    const { code, versionNo } = located
    const { artifact, versions } = await this.reader.unchecked(code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) return null
    const profile = this.support.profileOf(artifact.snapshot.type)
    return {
      target: { profile, code, versionNo, artifactId: artifact.snapshot.id },
      artifact,
      version,
      request,
    }
  }

  private async askStageReassignment({ target, version, request }: Affected, userId: string): Promise<void> {
    const line = await this.candidates.stageLine(target.profile, version, target.code, [request.requestedBy])
    const mine = stagedStateOf(request).find((r) => r.userId === userId && !r.removed)
    if (mine && !canHoldStage(line, mine.stage, userId))
      await this.support.requestReassignment(
        target,
        request.requestedBy,
        '결재자가 자격을 잃었습니다',
        `${mine.stage}단계 결재자를 다시 지정해 주세요`,
      )
  }

  private async dropReviewer(
    { target, artifact, version, request }: Affected,
    userId: string,
  ): Promise<void> {
    const { profile, code, versionNo } = target
    const area = await this.support.areaOf(profile, artifact)
    const scope = profile.scopeOf(version.body)
    const still = await this.architects.architects(area, scope)
    const requirements = await this.support.requirementsOf(profile, version, code)
    const members = await this.support.requirementMembers(requirements)
    const keeps = [...members.values()].some((set) => set.has(userId))
    if (still.some((a) => a.userId === userId) || keeps) return
    await this.support.inArea(profile.type, async () => {
      await this.reviews.removeReviewer(request.id, userId, new Date())
      await this.support.completeFor([reviewKind(profile, request)], target.artifactId, userId)
      await this.audit.record({
        action: `${profile.auditPrefix}.reviewer_removed`,
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo), userId, reason: 'lost-eligibility' },
      })
      const refreshed = await this.reviews.openRequest(request.versionId)
      const remaining = refreshed ? stateOf(refreshed).filter((r) => !r.removed) : []
      const divisions = new Map(still.map((a) => [a.userId, a.divisionCodes]))
      const unmet = unmetRequirements(
        requirements,
        remaining.map((r) => r.userId),
        members,
      )
      if (
        remaining.length === 0 ||
        missingCoverage(scope, remaining, divisions).length > 0 ||
        unmet.length > 0
      ) {
        await this.support.requestReassignment(
          target,
          request.requestedBy,
          '검토자가 자격을 잃었습니다',
          '검토자를 다시 지정해 주세요',
        )
        return
      }
      const actor = await this.lastApprover(refreshed)
      if (actor) await this.decisions.settle(profile.type, actor, code, versionNo)
    })
  }

  private async lastApprover(request: ReviewRequestRow | null) {
    const last = [...(request?.reviewers ?? [])]
      .filter((r) => r.decision === 'approved' && r.decidedAt)
      .sort((a, b) => (b.decidedAt?.getTime() ?? 0) - (a.decidedAt?.getTime() ?? 0))[0]
    return last ? this.subjects.load(last.userId) : null
  }
}
