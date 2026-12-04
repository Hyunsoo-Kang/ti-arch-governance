import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, formatCitation, parseCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import {
  insideArea,
  ReviewProfiles,
  ReviewWorkflow,
  REVIEW_REPOSITORY,
  type ReviewRepository,
} from '../../reviews/index.js'
import { type ItemRule, rulesOf } from '../domain/answers.js'
import { type BaselineItem, checkBody, type CmpBody, type ItemRow, summaryOf } from '../domain/cmp-body.js'
import type { TemplateItem } from '../domain/templates.js'
import { exceptionGroundKey } from '../domain/exception.js'
import { AssessmentRepository, type ResultRows } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { canJudge, isDivisionArchitect } from './access.js'
import { AssessmentReadiness } from './assessment-readiness.js'
import { scoreOfBody } from '../domain/score.js'
import { AssessmentGrounds, groundsOfBody } from './assessment-grounds.js'
import { AssessmentLoader } from './assessment-loader.js'
import { itemGroundsOf } from '../domain/item-grounds.js'
import {
  assessmentLink,
  CMP_APPROVED,
  CMP_ASSIGNED,
  CMP_DEPRECATION_REVIEW,
  CMP_REJECTED,
  CMP_REVIEW,
  CMP_REVIEWER_NEEDED,
  CMP_SELF_SUBMITTED,
  CMP_STAGE_TURN,
  CMP_STALE,
} from './kinds.js'
import { Technologies } from './technologies.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

type DecideInput = Parameters<ReviewWorkflow['decide']>[4]
type VersionLike = { id: string; title: string; body: unknown; versionNo: number }

/**
 * 평가 단계 결재(US5, FR-023~FR-033, research C10·C11·C12). 규칙은 검토 공통 모듈(ADR-0020·0022)에 두고, 컴플라이언스는
 * 프로필로 고정 결재선 틀, 사전 검사, 자가 점검 담당 제외, 예외 결재자 요건, 예외 승인 상태(waived), 승인 직전 재검사,
 * 결과(준수율·등급)·조회용 행을 더한다.
 */
@Injectable()
export class ComplianceReview implements OnModuleInit {
  constructor(
    @Inject(ReviewWorkflow) private readonly workflow: ReviewWorkflow,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(AssessmentGrounds) private readonly grounds: AssessmentGrounds,
    @Inject(AssessmentReadiness) private readonly readiness: AssessmentReadiness,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(Technologies) private readonly technologies: Technologies,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.profiles.register({
      type: 'CMP',
      noun: '평가',
      auditPrefix: 'cmp',
      kinds: {
        review: CMP_REVIEW,
        deprecationReview: CMP_DEPRECATION_REVIEW,
        rejected: CMP_REJECTED,
        reviewerNeeded: CMP_REVIEWER_NEEDED,
        approved: CMP_APPROVED,
        stageTurn: CMP_STAGE_TURN,
      },
      link: assessmentLink,
      // 평가 범위는 커널 부문(시스템 소속 부문)이다. 단계 방식만 쓰므로 부문 덮개 검사는 하지 않는다
      scopeOf: () => [],
      canEdit: (actor, _area, divisions) => divisions.some((d) => isDivisionArchitect(actor, d)),
      checkReady: async (version, code) => this.readiness.require(await this.artifactId(code), version),
      approvalStages: (version, code) => this.stages(version, code),
      excludedReviewers: async (_version, code) => {
        const row = await this.store.get(await this.artifactId(code))
        return row ? [row.assessorId, ...(row.selfCheckerId ? [row.selfCheckerId] : [])] : []
      },
      reviewerRequirements: async (version, code) => {
        const { body, templateVersion } = await this.readiness.context(await this.artifactId(code), version)
        return this.readiness.requirements(body, templateVersion)
      },
      beforeApproved: async (version, code) => {
        const stale = await this.staleness(version, code)
        if (stale.length > 0)
          throw new DomainError('assessment-stale', '결재 요청 이후 기준선 대조 결과가 바뀜', {
            data: { citations: stale },
          })
      },
      approvedStatus: async (version, code) => {
        const { body } = await this.readiness.context(await this.artifactId(code), version)
        return body.items.some((i) => i.judgment.value === 'exception') ? 'waived' : 'approved'
      },
      afterApproved: async (_actor, code, artifactId) => this.recordResult(code, artifactId),
      afterDeprecated: async () => {
        // 폐기는 평가 작성 서비스가 커널 즉시 폐기와 평가 행 표시를 함께 한다
      },
    })
  }

  readinessOf(actor: Subject, code: string) {
    return this.readiness.preview(actor, code)
  }

  stageCandidates(actor: Subject, code: string, versionNo: number) {
    return this.workflow.stageCandidates('CMP', actor, code, versionNo)
  }

  async request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    stages: readonly { order: number; userId: string }[],
  ): Promise<void> {
    // 요청과 할 일 정리를 한 트랜잭션에: 정리만 실패해 할 일이 남으면 다시 요청할 수도 없다
    await this.db.transaction(async () => {
      await this.workflow.requestStages('CMP', actor, code, versionNo, ifMatch, stages)
      const { artifact } = await this.reader.unchecked(code)
      for (const kind of [CMP_SELF_SUBMITTED, CMP_ASSIGNED, CMP_STALE])
        await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
    })
  }

  withdraw(actor: Subject, code: string, versionNo: number) {
    return this.workflow.withdraw('CMP', actor, code, versionNo)
  }

  replaceStageReviewer(actor: Subject, code: string, versionNo: number, order: number, userId: string) {
    return this.workflow.replaceStageReviewer('CMP', actor, code, versionNo, order, userId)
  }

  /**
   * 현재 단계 결재. 마지막 단계 승인 직전에 기준선·근거·증빙을 다시 보고(FR-029), 어긋남이 새로 생겼으면 요청을 철회하고
   * 기준선 대조를 다시 계산한 뒤 평가 담당에게 할 일을 남기고 409 assessment-stale로 막는다. 철회는 따로 확정한다.
   */
  async decide(actor: Subject, code: string, versionNo: number, input: DecideInput): Promise<void> {
    if (input.decision === 'approve' && (await this.isFinalTurn(actor, code, versionNo))) {
      const { artifact, version } = await this.loader.load(actor, code, versionNo)
      const stale = await this.staleness(version, code)
      if (stale.length > 0) {
        await this.sendBack(actor, code, versionNo, artifact.snapshot.id, stale)
        throw new DomainError('assessment-stale', '결재 요청 이후 기준선 대조 결과가 바뀜', {
          data: { citations: stale },
        })
      }
    }
    await this.workflow.decide('CMP', actor, code, versionNo, input)
  }

  /** 재검토 완료(FR-037): 시스템 부문 아키텍트, 의견 10자 이상 */
  async clearNeedsReview(actor: Subject, code: string, versionNo: number, comment: string): Promise<void> {
    const { artifact } = await this.loader.loadLatest(actor, code)
    const division = artifact.snapshot.divisionCodes[0]
    if (!division || !isDivisionArchitect(actor, division))
      throw new DomainError('forbidden', '부문 아키텍트만 재검토를 완료할 수 있음')
    await this.kernel.clearNeedsReview(actor, code, versionNo, comment, 'comment')
  }

  private async isFinalTurn(actor: Subject, code: string, versionNo: number): Promise<boolean> {
    const { artifact, versions } = await this.reader.unchecked(code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version || artifact.snapshot.type !== 'CMP') return false
    const request = await this.reviews.openRequest(version.id)
    const mine = request?.reviewers.find(
      (r) => r.userId === actor.userId && !r.removedAt && r.decision === 'pending',
    )
    if (!request || !mine?.stage) return false
    const max = Math.max(...request.reviewers.filter((r) => !r.removedAt).map((r) => r.stage ?? 0))
    return mine.stage === max
  }

  /** 새 기준선 어긋남(재계산 결과에 없는 B-n)과 대체·폐기된 근거·증빙 */
  private async staleness(version: VersionLike, code: string): Promise<string[]> {
    const artifactId = await this.artifactId(code)
    const { body, row } = await this.readiness.context(artifactId, version)
    const system = await this.loader.requireSystem(row.systemId)
    return [
      ...(await this.technologies.staleConflicts(body, system)),
      ...(await this.readiness.retired(version.id)),
    ]
  }

  /** 철회 → 기준선 대조 다시 계산 → 평가 담당 할 일(같은 트랜잭션, 확정) */
  private async sendBack(
    actor: Subject,
    code: string,
    versionNo: number,
    artifactId: string,
    stale: string[],
  ) {
    await this.db.transaction(async () => {
      await this.workflow.withdraw('CMP', actor, code, versionNo)
      await insideArea('CMP', async () => {
        const { artifact, versions } = await this.reader.unchecked(code)
        const version = versions.find((v) => v.versionNo === versionNo)
        const row = await this.store.get(artifactId)
        const meta = version ? await this.store.version(version.id) : null
        const templateVersion = meta ? await this.templates.version(meta.templateVersionId) : null
        if (!version || !row || !meta || !templateVersion) return
        const system = await this.loader.requireSystem(row.systemId)
        const body = checkBody(
          version.body,
          templateVersion.items.map((i) => i.no),
        )
        const next = await this.technologies.reconcile(body, system)
        await this.kernel.editDraft(
          actor,
          code,
          versionNo,
          version.lock,
          { title: version.title, summary: summaryOf(next), body: next },
          { quiet: true },
        )
        await this.grounds.sync(
          actor,
          { code, versionNo, versionId: version.id },
          templateVersion.items,
          next,
        )
        await this.inbox.assign({
          assigneeId: row.assessorId,
          kind: CMP_STALE,
          sourceArtifactId: artifact.snapshot.id,
          reason: '결재 요청 이후 기준선 대조 결과가 바뀜',
          title: `${formatCitation(code, versionNo)} 새 기준선 어긋남이 생겨 결재를 되돌렸습니다: ${stale.join(', ')}`,
          link: assessmentLink(code),
        })
      })
      await this.audit.record({
        action: 'cmp_assessment.sent_back',
        targetType: 'artifact',
        targetId: code,
        after: { citation: formatCitation(code, versionNo), stale },
      })
    })
  }

  private async stages(version: VersionLike, code: string) {
    const { artifact } = await this.reader.unchecked(code)
    const meta = await this.store.version(version.id)
    if (!meta) throw new DomainError('not-found', '평가 버전 없음')
    const line = await this.templates.line(meta.lineVersionId)
    if (!line) throw new DomainError('not-found', '결재선 틀 없음')
    return { stages: line.stages, divisions: artifact.snapshot.divisionCodes }
  }

  /**
   * 마지막 단계 승인 뒤 같은 트랜잭션(C11·C12·C13): 준수율·등급 저장, 항목 판정·근거 조회용 행, 예외 행.
   */
  private async recordResult(code: string, artifactId: string): Promise<void> {
    const { artifact } = await this.reader.unchecked(code)
    const approved = artifact.approved
    if (!approved) return
    const { body, templateVersion } = await this.readiness.context(artifactId, approved)
    const rule = rulesOf(templateVersion.items)
    const score = scoreOfBody(body, rule, templateVersion.passThreshold)
    await this.store.updateVersion(approved.id, {
      rate: score.rate,
      grade: score.grade,
      counts: score.counts,
      approvedAt: approved.approvedAt ?? new Date(),
    })
    await this.store.writeResults(
      artifactId,
      approved.id,
      await this.resultRows(body, templateVersion.items, rule),
    )
    await this.audit.record({
      action: 'cmp_assessment.result_recorded',
      targetType: 'artifact',
      targetId: code,
      after: {
        citation: formatCitation(code, approved.versionNo),
        status: approved.status,
        rate: score.rate,
        grade: score.grade,
        counts: score.counts,
      },
    })
  }

  private async resultRows(
    body: CmpBody,
    templateItems: readonly TemplateItem[],
    rule: (key: string) => ItemRule,
  ): Promise<ResultRows> {
    const byNo = new Map(templateItems.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const groundIds = await this.groundArtifactIds(templateItems, body)
    const rows: ResultRows = { judgments: [], grounds: [], exceptions: [] }
    for (const item of body.items) {
      const value = item.judgment.value
      if (!value) continue
      rows.judgments.push({ itemKey: item.key, value, required: rule(item.key).required })
      for (const g of itemGroundsOf(item.key, baselineOf, byNo)) {
        const id = groundIds.get(g.code)
        if (id)
          rows.grounds.push({
            itemKey: item.key,
            groundArtifactId: id,
            groundVersionNo: g.versionNo,
            groundItemNo: g.itemNo ?? 0,
          })
      }
      if (value === 'exception' && item.exception)
        rows.exceptions.push(await this.exceptionRow(item.key, item.exception, baselineOf.get(item.key)))
    }
    return rows
  }

  private async groundArtifactIds(
    templateItems: readonly TemplateItem[],
    body: CmpBody,
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>()
    for (const g of groundsOfBody(templateItems, body)) {
      if (ids.has(g.code)) continue
      const target = await orNullIfMissing(this.reader.unchecked(g.code))
      if (target) ids.set(g.code, target.artifact.snapshot.id)
    }
    return ids
  }

  private async exceptionRow(
    itemKey: string,
    exception: NonNullable<ItemRow['exception']>,
    baseline: BaselineItem | undefined,
  ): Promise<ResultRows['exceptions'][number]> {
    const groundKey = exceptionGroundKey(itemKey, baseline)
    switch (exception.kind) {
      case 'adr': {
        // ADR 예외는 가리키는 ADR이 있어야 한다 — 못 찾으면 대상 없는 예외로 남기지 않고 승인을 막는다
        const adr = parseCitation(exception.adr)
        const adrTarget = adr ? await orNullIfMissing(this.reader.unchecked(adr.code)) : null
        if (!adr || !adrTarget)
          throw new DomainError('invalid-reference', `예외 근거 ADR을 찾을 수 없음: ${exception.adr}`, {
            data: { itemKey },
          })
        return {
          itemKey,
          groundKey,
          kind: 'adr',
          adrArtifactId: adrTarget.artifact.snapshot.id,
          adrVersionNo: adr.versionNo,
          reason: null,
          expiresOn: null,
        }
      }
      case 'own':
        return {
          itemKey,
          groundKey,
          kind: 'own',
          adrArtifactId: null,
          adrVersionNo: null,
          reason: exception.reason,
          expiresOn: new Date(`${exception.expiresOn}T00:00:00.000Z`),
        }
      default: {
        const unreachable: never = exception
        return unreachable
      }
    }
  }

  private async artifactId(code: string): Promise<string> {
    const { artifact } = await this.reader.unchecked(code)
    return artifact.snapshot.id
  }

  /** 결정 권한 화면 표시(현재 단계 결재자) */
  canDecide(actor: Subject, division: DivisionCode): boolean {
    return canJudge(actor, division)
  }
}
