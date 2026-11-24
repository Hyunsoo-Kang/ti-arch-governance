import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader } from '../../artifacts/index.js'
import { ReviewProfiles, ReviewWorkflow } from '../../reviews/index.js'
import { isOpenStatus } from '../domain/finding.js'
import { checkResult, type ReviewResult } from '../domain/result.js'
import { parseBody } from '../domain/rev-body.js'
import { canCreateReview, isDivisionArchitect } from './access.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { ReviewReadiness } from './review-readiness.js'
import { ReviewWriter } from './review-writer.js'

export const REV_REVIEW = 'rev_review'
export const REV_STAGE_TURN = 'rev_stage_turn'
export const REV_REJECTED = 'rev_rejected'
export const REV_REVIEWER_NEEDED = 'rev_reviewer_needed'
export const REV_APPROVED = 'rev_approved'
const REV_DEPRECATION_REVIEW = 'rev_deprecation_review'

type DecideInput = Parameters<ReviewWorkflow['decide']>[4]
type VersionLike = { id: string; title: string; body: unknown; versionNo: number }

/**
 * 리뷰 순차 결재(US3, FR-016~FR-021). 규칙은 검토 공통 모듈(ADR-0020·0022)에 두고, 리뷰는 프로필로
 * 결재선 틀(단계·영역·시스템 부문), 사전 검사, 결과(통과·조건부 통과), 근거 대체·폐기 차단을 더한다.
 */
@Injectable()
export class RevReview implements OnModuleInit {
  constructor(
    @Inject(ReviewWorkflow) private readonly workflow: ReviewWorkflow,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(ReviewWriter) private readonly writer: ReviewWriter,
    @Inject(ReviewReadiness) private readonly readiness: ReviewReadiness,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  onModuleInit(): void {
    this.profiles.register({
      type: 'REV',
      noun: '리뷰',
      auditPrefix: 'rev',
      kinds: {
        review: REV_REVIEW,
        deprecationReview: REV_DEPRECATION_REVIEW,
        rejected: REV_REJECTED,
        reviewerNeeded: REV_REVIEWER_NEEDED,
        approved: REV_APPROVED,
        stageTurn: REV_STAGE_TURN,
      },
      link: (code) => `/reviews/${code}`,
      scopeOf: (body) => [parseBody(body).division],
      // 리뷰는 커널 영역이 없다. 편집은 시스템 부문 수행팀·아키텍트(작성자·담당자는 리뷰 모듈이 읽기에서 거름)
      canEdit: (actor, _area, divisions) =>
        divisions.some((d) => canCreateReview(actor, d) || isDivisionArchitect(actor, d)),
      checkReady: (version, code) => this.checkReady(version, code),
      approvalStages: async (version) => {
        const body = parseBody(version.body)
        const line = await this.gates.line(body.templates.approvalLineVersionId)
        if (!line) throw new DomainError('not-found', '결재선 틀 없음')
        return { stages: line.stages, divisions: [body.division] }
      },
      checkFinal: async (_version, code, extra) => {
        const review = await this.reviewOf(code)
        const open = (await this.findings.list(review.artifactId)).filter((f) => isOpenStatus(f.status))
        checkResult(extra, open)
      },
      afterApproved: async (_actor, code, artifactId, _area, extra) => {
        const result = extra as ReviewResult
        await this.store.setResult(artifactId, result, new Date())
        await this.audit.record({
          action: 'rev.result_recorded',
          targetType: 'artifact',
          targetId: code,
          after: { result },
        })
      },
      afterDeprecated: async (artifactId) => {
        await this.store.discard(artifactId, new Date())
      },
    })
  }

  stageCandidates(actor: Subject, code: string, versionNo: number) {
    return this.workflow.stageCandidates('REV', actor, code, versionNo)
  }

  /** 결재 요청(FR-014·FR-016·FR-019a) */
  async request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    stages: readonly { order: number; userId: string }[],
  ): Promise<void> {
    await this.workflow.requestStages('REV', actor, code, versionNo, ifMatch, stages)
  }

  withdraw(actor: Subject, code: string, versionNo: number) {
    return this.workflow.withdraw('REV', actor, code, versionNo)
  }

  replaceStageReviewer(actor: Subject, code: string, versionNo: number, order: number, userId: string) {
    return this.workflow.replaceStageReviewer('REV', actor, code, versionNo, order, userId)
  }

  /** 현재 단계 결재. 승인은 단계마다 근거가 아직 현재 버전인지 다시 본다(FR-019a) */
  async decide(actor: Subject, code: string, versionNo: number, input: DecideInput): Promise<void> {
    if (input.decision === 'approve') {
      const { version } = await this.writer.load(actor, code, versionNo)
      await this.readiness.requireCurrentGrounds(version.id)
    }
    await this.workflow.decide('REV', actor, code, versionNo, input)
  }

  /** 미승인 리뷰 폐기(FR-029): 시스템 부문 아키텍트, 커널 즉시 폐기 + review.discarded_at */
  async discard(actor: Subject, code: string, reason: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'REV') throw new DomainError('not-found', '리뷰 없음')
    if (artifact.approved) throw new DomainError('conflict', '승인된 적 있는 리뷰는 폐기할 수 없음')
    const division = artifact.snapshot.divisionCodes[0]
    if (!division || !isDivisionArchitect(actor, division))
      throw new DomainError('forbidden', '시스템 부문 아키텍트만 폐기할 수 있음')
    await this.workflow.requestDeprecation('REV', actor, code, { reason })
  }

  /** 재검토 완료(FR-027): 시스템 부문 아키텍트가 의견과 함께 해제한다 */
  async clearNeedsReview(actor: Subject, code: string, versionNo: number, comment: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    const division = artifact.snapshot.divisionCodes[0]
    if (artifact.snapshot.type !== 'REV' || !division) throw new DomainError('not-found', '리뷰 없음')
    if (!isDivisionArchitect(actor, division))
      throw new DomainError('forbidden', '부문 아키텍트만 재검토를 완료할 수 있음')
    if (comment.trim().length < 10)
      throw new DomainError('validation', '의견이 너무 짧음', {
        errors: [{ field: 'comment', message: '의견을 10자 이상 적어 주세요' }],
      })
    await this.kernel.clearNeedsReview(actor, code, versionNo, comment.trim())
  }

  async reviewOf(code: string) {
    const { artifact } = await this.reader.unchecked(code)
    const review = await this.store.review(artifact.snapshot.id)
    if (!review) throw new DomainError('not-found', '리뷰 없음')
    return review
  }

  private async checkReady(version: VersionLike, code: string): Promise<void> {
    const { artifact } = await this.reader.unchecked(code)
    const { problems } = await this.readiness.of(artifact.snapshot.id, version)
    const retired = problems.find((p) => p.code === 'grounds-retired')
    if (retired) await this.readiness.requireCurrentGrounds(version.id)
    if (problems.length > 0)
      throw new DomainError('not-ready', problems[0]?.message ?? '결재를 요청할 수 없음', {
        data: { problems },
      })
  }
}
