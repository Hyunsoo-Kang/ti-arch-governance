import { scopeClients } from '../../../shared/scope/document-scope.js'
import { webLinks } from '@tig/rules'
import { Database } from '../../../shared/prisma/transaction.js'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { canEditAreaDocument, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { InboxService } from '../../inbox/index.js'
import { ReviewProfiles, ReviewWorkflow } from '../../reviews/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  type AdrBody,
  checkReason,
  parseBody,
  scopeDivisions,
  type StoredConflict,
} from '../domain/adr-body.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { baselineRequirement } from '../domain/requirement-label.js'
import { AdrViews } from './adr-views.js'
import { AdrLoader } from './adr-loader.js'
import { ADR_WORK } from './adr-work-kinds.js'
import { AdrWriter } from './adr-writer.js'

type DecideInput = Parameters<ReviewWorkflow['decide']>[4]
type DeprecationInput = Parameters<ReviewWorkflow['requestDeprecation']>[3]
type VersionLike = { id: string; title: string; body: unknown; versionNo: number }
type Conflicts = Awaited<ReturnType<BaselineConformance['check']>>

/** 어긋남이 있으면 새 사유로 스냅숏을 남기고, 사유가 없으면 이미 남긴 예외를 유지한다 */
function exceptionFor(conflicts: Conflicts, reason: string | undefined, body: AdrBody): AdrBody['exception'] {
  if (conflicts.length === 0) return null
  if (!reason?.trim()) return body.exception
  return {
    reason: checkReason(reason),
    conflicts: conflicts.map((c): StoredConflict => ({
      technologyId: c.technologyId,
      citation: c.citation,
      level: c.level,
      versionLabel: c.versionLabel,
      division: c.division,
    })),
  }
}

/**
 * ADR 검토(US2·US4). 규칙은 공통 검토 워크플로(ADR-0020)에 두고, ADR은 프로필로 제안 차단·예외 사유·
 * 기준선 검토자 요건(ADR-0021)·승인 직전 재검사·승인 후 대체 적용을 더한다.
 */
@Injectable()
export class AdrReview implements OnModuleInit {
  constructor(
    @Inject(ReviewWorkflow) private readonly workflow: ReviewWorkflow,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(AdrLoader) private readonly loader: AdrLoader,
    @Inject(AdrViews) private readonly views: AdrViews,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.profiles.register({
      type: 'ADR',
      noun: '결정',
      auditPrefix: 'adr',
      kinds: {
        review: ADR_WORK.review,
        deprecationReview: ADR_WORK.deprecationReview,
        rejected: ADR_WORK.rejected,
        reviewerNeeded: ADR_WORK.reviewerNeeded,
        approved: ADR_WORK.approved,
      },
      link: (code) => webLinks.artifact('ADR', code),
      scopeOf: (body) => scopeDivisions(parseBody(body).scope),
      canEdit: canEditAreaDocument,
      areaOf: async (artifactId) => {
        const row = await this.adrs.adr(artifactId)
        if (!row) throw new DomainError('not-found', 'ADR 없음')
        return row.architectArea
      },
      checkReady: (version, code) => this.checkReady(version, code),
      reviewerRequirements: (version) => this.requirements(version),
      beforeApproved: (version, code) => this.beforeApproved(version, code),
      afterApproved: (actor, code, artifactId) => this.afterApproved(actor, code, artifactId),
      afterDeprecated: async (artifactId, replacementArtifactId) => {
        if (replacementArtifactId) await this.adrs.setSupersededBy(artifactId, replacementArtifactId)
      },
    })
  }

  candidates(actor: Subject, code: string, versionNo: number) {
    return this.workflow.candidates('ADR', actor, code, versionNo)
  }

  /** 검토 요청(FR-008·FR-010): 어긋남이 있으면 예외 사유와 그 시점 어긋남 스냅숏을 먼저 남긴다 */
  async request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
    exceptionReason?: string,
  ): Promise<void> {
    // 예외 기록과 검토 요청은 한 트랜잭션 — 요청이 실패하면 예외 스냅숏만 남지 않게
    await this.db.transaction(async () => {
      const { version } = await this.loader.loadEditable(actor, code, versionNo)
      if (ifMatch !== undefined && ifMatch !== `"${version.lock}"`)
        throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
      const body = parseBody(version.body)
      const exception = exceptionFor(await this.conflictsOf(body), exceptionReason, body)
      await this.writer.recordException(actor, code, versionNo, exception)
      const refreshed = (await this.reader.visible(actor, code)).versions.find(
        (v) => v.versionNo === versionNo,
      )
      await this.workflow.request(
        'ADR',
        actor,
        code,
        versionNo,
        refreshed ? `"${refreshed.lock}"` : ifMatch,
        reviewerIds,
      )
    })
  }

  requestDeprecation(actor: Subject, code: string, input: DeprecationInput) {
    return this.workflow.requestDeprecation('ADR', actor, code, input)
  }

  withdraw(actor: Subject, code: string, versionNo: number) {
    return this.workflow.withdraw('ADR', actor, code, versionNo)
  }

  addReviewers(actor: Subject, code: string, versionNo: number, userIds: readonly string[]) {
    return this.workflow.addReviewers('ADR', actor, code, versionNo, userIds)
  }

  removeReviewer(actor: Subject, code: string, versionNo: number, userId: string) {
    return this.workflow.removeReviewer('ADR', actor, code, versionNo, userId)
  }

  decide(actor: Subject, code: string, versionNo: number, input: DecideInput) {
    return this.workflow.decide('ADR', actor, code, versionNo, input)
  }

  /** 재검토 완료(FR-018): 같은 영역 아키텍트가 의견을 남기고 표시·할 일을 해제한다 */
  async clearNeedsReview(actor: Subject, code: string, versionNo: number, reason: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'ADR') throw new DomainError('not-found', 'ADR 없음')
    const area = await this.loader.areaOf(artifact)
    if (!canEditAreaDocument(actor, area, artifact.snapshot.divisionCodes))
      throw new DomainError('forbidden', 'ADR 편집 권한 없음')
    await this.kernel.clearNeedsReview(actor, code, versionNo, reason, 'reason')
  }

  private async checkReady(version: VersionLike, code: string): Promise<void> {
    const { artifact } = await this.reader.unchecked(code)
    const area = await this.loader.areaOf(artifact)
    if (!(await this.loader.ownerIsArchitect(artifact, area)))
      throw new DomainError('proposal-not-owned', '제안은 아키텍트가 넘겨받은 뒤 검토를 요청할 수 있음')
    const { problems, conflicts } = await this.views.readinessOf(version)
    const blocking = problems.find((p) => p.blocking)
    if (blocking)
      throw new DomainError(
        blocking.type === 'invalid-supersede' ? 'invalid-supersede' : 'incomplete',
        blocking.message,
        {
          data: { problems: problems.filter((p) => p.blocking) },
        },
      )
    const recorded = new Set(parseBody(version.body).exception?.conflicts.map((c) => c.citation) ?? [])
    const missing = conflicts.filter((c) => !recorded.has(c.citation))
    if (missing.length > 0)
      throw new DomainError('baseline-exception-required', '기준선과 어긋나 예외 사유가 필요함', {
        data: { conflicts: missing.map((c) => c.citation) },
      })
  }

  /** 어긋난 기준선마다 그 기준선의 영역·적용 범위 아키텍트 한 명 이상(FR-008a) */
  private async requirements(version: VersionLike) {
    const conflicts = await this.conflictsOf(parseBody(version.body))
    const byBaseline = new Map(conflicts.map((c) => [c.baseline.code, c.baseline]))
    return [...byBaseline.values()].map((b) => ({
      ...baselineRequirement(b),
      area: b.area,
      divisions: b.scope,
    }))
  }

  /** 승인 직전 재검사(FR-008·FR-013): 새 어긋남, 대체 대상 상태 */
  private async beforeApproved(version: VersionLike, code: string): Promise<void> {
    const body = parseBody(version.body)
    const conflicts = await this.conflictsOf(body)
    const recorded = new Set(body.exception?.conflicts.map((c) => c.citation) ?? [])
    const fresh = conflicts.filter((c) => !recorded.has(c.citation))
    if (fresh.length > 0)
      throw new DomainError('baseline-conflict-changed', '검토 중 기준선이 바뀌어 새 어긋남이 생김', {
        data: { conflicts: fresh.map((c) => c.citation) },
      })
    const supersedes = await this.views.supersedes(version.id)
    const stale = supersedes.filter((s) => s.status !== 'approved')
    if (stale.length > 0)
      throw new DomainError(
        'invalid-supersede',
        `${stale.map((s) => s.code).join(', ')}는 이미 대체·폐기됨`,
        {
          data: { code },
        },
      )
  }

  /** 승인 후: 대체 적용(FR-015), 부문 정리, 제안 대기 할 일 정리 */
  private async afterApproved(actor: Subject, code: string, artifactId: string): Promise<void> {
    const { artifact } = await this.reader.unchecked(code)
    // 확정 뒤 정리(대체 처리·부문 동기화)는 담당자 권한으로 한다. 마지막 승인자가 검토자 요건으로 지정된
    // 다른 부문 아키텍트(예: 전사 공통)면 이 ADR의 부문 권한이 없을 수 있다(ADR-0021).
    const steward = (await this.subjects.load(artifact.snapshot.ownerId)) ?? actor
    const approved = artifact.approved
    if (approved)
      for (const target of await this.views.supersedes(approved.id)) {
        const loaded = await this.reader.unchecked(target.code)
        await this.workflow.deprecate('ADR', steward, target.code, `${code}로 대체됨`, code)
        await this.adrs.setSupersededBy(loaded.artifact.snapshot.id, artifactId)
        await this.inbox.notify({
          recipientId: loaded.artifact.snapshot.ownerId,
          kind: ADR_WORK.superseded,
          title: `${target.code}이 ${code}로 대체되었습니다`,
          link: webLinks.artifact('ADR', target.code),
        })
        await this.audit.record({
          action: 'adr.superseded',
          targetType: 'artifact',
          targetId: target.code,
          after: { supersededBy: code },
        })
      }
    await this.writer.syncDivisions(steward, code)
    await this.inbox.completeWorkItems({ kind: ADR_WORK.proposalWaiting, sourceArtifactId: artifactId })
  }

  private conflictsOf(body: AdrBody): Promise<Conflicts> {
    return this.conformance.check({
      divisionCodes: scopeDivisions(body.scope),
      clientIds: scopeClients(body.scope),
      technologyIds: body.technologyIds,
    })
  }
}
