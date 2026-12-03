import { Inject, Injectable } from '@nestjs/common'
import { authorize, type DivisionCode, isRequestedStatus, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import {
  ArtifactReader,
  etagOf,
  formatCitation,
  isEditableVersion,
  userRef,
  type UserRefView,
} from '../../artifacts/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'
import { rulesOf } from '../domain/answers.js'
import { checkBody, type CmpBody } from '../domain/cmp-body.js'
import { addDays, EXCEPTION_NOTICE_DAYS, isExpired } from '../domain/exception.js'
import { isRequestedStage } from '../domain/stage.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { canJudge, canSelfCheck, seesProgressOnly } from './access.js'
import { AssessmentItemViews } from './assessment-item-views.js'
import { permissionsOf } from './assessment-permissions.js'
import { progressRow } from './assessment-progress.js'
import { scoreView } from './assessment-score.js'
import { type AssessmentSource, sourceSelect } from './assessment-source.js'

/**
 * 평가 읽기 모양(US7, FR-040~FR-042, research C15·C20). 영업은 결재 요청 이후 평가의 진행 모양(AssessmentProgress)만 받는다.
 */
@Injectable()
export class AssessmentViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(AssessmentItemViews) private readonly itemViews: AssessmentItemViews,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async sources(where: Record<string, unknown>): Promise<AssessmentSource[]> {
    return (await this.db.client.artifact.findMany({
      where: { type: 'CMP', ...where },
      select: sourceSelect,
    })) as unknown as AssessmentSource[]
  }

  /** 'full' = 전체, 'progress' = 영업 진행 모양, null = 볼 수 없음 */
  access(actor: Subject, source: AssessmentSource): 'full' | 'progress' | null {
    const division = (source.divisions[0]?.division.code ?? 'COMMON') as DivisionCode
    const full = source.versions.some((v) =>
      authorize(actor, 'artifact.read', {
        type: 'CMP',
        architectArea: null,
        divisionCodes: [division],
        authorId: source.authorId,
        ownerId: source.ownerId,
        participantIds: v.participants.map((p) => p.userId),
        approved: v.approvedAt !== null,
      }),
    )
    if (full) return 'full'
    const requested = source.versions.some((v) => isRequestedStatus(v.status))
    return requested && !source.complianceAssessment?.discardedAt && seesProgressOnly(actor, division)
      ? 'progress'
      : null
  }

  /** 진행 모양(목록 줄·영업 상세·현황판·시스템 화면) */
  async progress(sources: readonly AssessmentSource[], options: { comments?: boolean } = {}) {
    const latest = sources.flatMap((s) => {
      const last = s.versions.at(-1)
      return last ? [last] : []
    })
    const requests = await this.reviews.requests(latest.map((v) => v.id))
    const lineIds = [
      ...new Set(latest.flatMap((v) => (v.complianceVersion ? [v.complianceVersion.lineVersionId] : []))),
    ]
    const lines = new Map(
      (await Promise.all(lineIds.map((id) => this.templates.line(id)))).flatMap((l) =>
        l ? [[l.id, l] as const] : [],
      ),
    )
    const users = await this.reader.users(requests.flatMap((r) => r.reviewers.map((v) => v.userId)))
    const ctx = { lines, requests, users, today: kstToday(), comments: options.comments ?? false }
    return sources.flatMap((s) => {
      const row = progressRow(s, ctx)
      return row ? [row] : []
    })
  }

  /** 상세(FR-042). 영업은 진행 모양, 결재 요청 전이면 404 */
  async detail(actor: Subject, code: string) {
    const [source] = await this.sources({ code })
    if (!source?.complianceAssessment) throw new DomainError('not-found', '평가 없음')
    const access = this.access(actor, source)
    if (!access) throw new DomainError('not-found', '평가 없음')
    const [progress] = await this.progress([source], { comments: access === 'full' })
    if (!progress) throw new DomainError('not-found', '평가 없음')
    if (access === 'progress') return { ...progress, kind: 'progress' as const }
    const { artifact, versions } = await this.reader.visible(actor, code)
    const shown = versions.find((v) => v.versionNo === artifact.snapshot.approvedVersionNo) ?? versions.at(-1)
    if (!shown) throw new DomainError('not-found', '평가 없음')
    const row = source.complianceAssessment
    const users = await this.reader.users([row.assessorId, row.selfCheckerId])
    const latest = versions.at(-1)
    const active = artifact.snapshot.lifecycle === 'active'
    const approverIds = approverIdsOf(await this.reviews.requests(versions.map((v) => v.id)))
    const assessment = await this.store.get(row.artifactId)
    if (!assessment) throw new DomainError('not-found', '평가 없음')
    const permissions = permissionsOf(actor, {
      division: artifact.snapshot.divisionCodes[0] as DivisionCode,
      assessment,
      active,
      editable: active && latest !== undefined && isEditableVersion(latest),
      latest,
      approved: artifact.approved !== null,
      approvedVersionNo: artifact.snapshot.approvedVersionNo,
      approverIds,
      pendingReviewerIds: new Set(
        progress.stages.flatMap((s) => (s.decision === 'pending' && s.reviewer ? [s.reviewer.id] : [])),
      ),
    })
    return {
      ...progress,
      kind: 'detail' as const,
      assessor: userRef(users, row.assessorId),
      selfChecker: row.selfCheckerId ? userRef(users, row.selfCheckerId) : null,
      version: await this.versionView(actor, code, shown.versionNo),
      latestVersionNo: latest?.versionNo ?? shown.versionNo,
      versions: versions.map((v) => ({
        versionNo: v.versionNo,
        status: v.status,
        approvedAt: v.approvedAt?.toISOString() ?? null,
      })),
      exceptions: artifact.approved ? await this.exceptionRows(code, artifact.approved.id, true) : [],
      permissions,
    }
  }

  /** 버전 하나(AssessmentVersion): 항목(평가표·기준선 대조)·사용 기술·고정 버전·자가 점검 상태·점수 */
  async versionView(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '평가 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const row = await this.store.get(artifact.snapshot.id)
    const meta = await this.store.version(version.id)
    if (!row || !meta) throw new DomainError('not-found', '평가 없음')
    const templateVersion = await this.templates.version(meta.templateVersionId)
    const line = await this.templates.line(meta.lineVersionId)
    const template = await this.templates.template(row.templateId)
    if (!templateVersion || !line || !template) throw new DomainError('not-found', '평가표 없음')
    const body: CmpBody = checkBody(
      version.body,
      templateVersion.items.map((i) => i.no),
    )
    const division = artifact.snapshot.divisionCodes[0] as DivisionCode
    const rule = rulesOf(templateVersion.items)
    const techName = await this.itemViews.technologyNames(body)
    const items = await this.itemViews.items(body, templateVersion.items, rule, techName)
    const openRequest = await this.reviews.openRequest(version.id)
    const editableStatus =
      isEditableVersion(version) && !openRequest && artifact.snapshot.lifecycle === 'active'
    const submitter = meta.selfSubmittedBy
      ? await this.reader.users([meta.selfSubmittedBy])
      : new Map<string, UserRefView>()
    return {
      code,
      versionNo,
      status: version.status,
      title: version.title,
      citation: formatCitation(code, versionNo),
      items,
      technologies: body.technologies.map((t) => ({
        id: t.technologyId,
        name: techName.get(t.technologyId) ?? '',
        source: t.source,
        from: t.from ?? null,
      })),
      removedTechnologies: body.removedTechnologies.map((t) => ({
        id: t.technologyId,
        name: techName.get(t.technologyId) ?? '',
        reason: t.reason,
      })),
      template: { id: template.id, name: template.name, versionNo: templateVersion.versionNo },
      approvalLine: { ...line, createdAt: line.createdAt.toISOString() },
      selfCheck: {
        submittedAt: meta.selfSubmittedAt?.toISOString() ?? null,
        submittedBy: meta.selfSubmittedBy ? userRef(submitter, meta.selfSubmittedBy) : null,
        byArchitect: meta.selfByArchitect,
        required: row.selfCheckerId !== null,
      },
      score: scoreView(meta, body, rule, templateVersion.passThreshold),
      needsReviewSince: version.needsReviewSince?.toISOString() ?? null,
      needsReviewCauses: version.needsReviewSince ? await this.causes(version.id) : [],
      etag: etagOf(version.lock),
      editable: {
        selfCheck: editableStatus && !meta.selfSubmittedAt && canSelfCheck(actor, row, division),
        judgment:
          editableStatus &&
          (meta.selfSubmittedAt !== null || row.selfCheckerId === null) &&
          canJudge(actor, division),
      },
    }
  }

  /** 예외 행(승인 버전). 영업 응답에는 사유를 넣지 않는다 */
  async exceptionRows(code: string, versionId: string, withReason: boolean) {
    const rows = await this.store.exceptionsOf(versionId)
    const today = kstToday()
    const located = await this.reader.locate(versionId)
    const adrCodes = new Map<string, string | null>()
    for (const r of rows)
      if (r.adrArtifactId && !adrCodes.has(r.adrArtifactId))
        adrCodes.set(r.adrArtifactId, await this.reader.codeOf(r.adrArtifactId))
    return rows.map((r) => {
      const expiresOn = isoDay(r.expiresOn)
      const adrCode = r.adrArtifactId ? adrCodes.get(r.adrArtifactId) : null
      return {
        assessmentCode: code,
        versionNo: located?.versionNo ?? null,
        itemKey: r.itemKey,
        kind: r.kind,
        adr: adrCode && r.adrVersionNo ? formatCitation(adrCode, r.adrVersionNo) : null,
        reason: withReason ? r.reason : null,
        expiresOn,
        valid: !isExpired(expiresOn, today),
        expiringSoon:
          expiresOn !== null &&
          !isExpired(expiresOn, today) &&
          expiresOn <= addDays(today, EXCEPTION_NOTICE_DAYS),
      }
    })
  }

  /** 재검토 이유: 근거·증빙 중 폐기·대체되었거나 새 승인 버전이 있는 것 */
  async causes(versionId: string): Promise<string[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: { in: ['grounds', 'evidence'] } },
      select: {
        relation: true,
        toVersionNo: true,
        to: { select: { code: true, lifecycle: true, approvedVersionNo: true } },
      },
    })
    return refs.flatMap((r) => {
      const kind = r.relation === 'evidence' ? '증빙' : '근거'
      if (r.to.lifecycle === 'deprecated') return [`${kind} ${r.to.code}이 폐기됨`]
      if (r.to.approvedVersionNo !== null && r.to.approvedVersionNo > r.toVersionNo)
        return [`${kind} ${r.to.code}이 v${r.to.approvedVersionNo}로 개정됨`]
      return []
    })
  }

  /** 영업이 볼 수 있는 단계 */
  static visibleToSales(stage: string): boolean {
    return isRequestedStage(stage)
  }
}

function approverIdsOf(requests: readonly ReviewRequestRow[]): Set<string> {
  return new Set(
    requests
      .filter((r) => r.kind === 'approve' && (r.status === 'open' || r.status === 'approved'))
      .flatMap((r) => r.reviewers.filter((v) => v.stage !== null && !v.removedAt).map((v) => v.userId)),
  )
}
