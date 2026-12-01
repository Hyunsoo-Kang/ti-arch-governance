import { Inject, Injectable } from '@nestjs/common'
import { authorize, type DivisionCode, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader, etagOf, formatCitation, userRef, type UserRefView } from '../../artifacts/index.js'
import { evidenceLabel, ReviewEvidence } from '../../gate-reviews/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'
import { remediated, type ActionStatus } from '../domain/action.js'
import { differs, rulesOf } from '../domain/answers.js'
import { type CitationRef, checkBody, type CmpBody, isBaselineKey, keyNo } from '../domain/cmp-body.js'
import { addDays, EXCEPTION_NOTICE_DAYS, isExpired, kstToday } from '../domain/exception.js'
import { scoreOf } from '../domain/score.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository } from '../infrastructure/prisma-template.repository.js'
import { canJudge, canReassign, canSelfCheck, isDivisionArchitect, seesProgressOnly } from './access.js'
import { Grounds, parseGroundCitation } from './grounds.js'
import { REQUESTED_STAGES, stageOf } from './stage.js'

const EDITABLE = ['draft', 'rejected']

export const sourceSelect = {
  id: true,
  code: true,
  authorId: true,
  ownerId: true,
  approvedVersionNo: true,
  latestVersionNo: true,
  lifecycle: true,
  divisions: { select: { division: { select: { code: true } } } },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      id: true,
      versionNo: true,
      status: true,
      title: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
      complianceVersion: {
        select: {
          selfSubmittedAt: true,
          rate: true,
          grade: true,
          lineVersionId: true,
          approvedAt: true,
        },
      },
    },
  },
  complianceAssessment: {
    select: {
      artifactId: true,
      systemId: true,
      discardedAt: true,
      assessorId: true,
      selfCheckerId: true,
      system: { select: { id: true, name: true, mergedInto: { select: { id: true, name: true } } } },
      campaign: { select: { id: true, name: true, dueOn: true } },
      actions: { select: { status: true, dueOn: true } },
      exceptions: { select: { versionId: true } },
    },
  },
} as const

type Prisma = Database['client']
export type AssessmentSource = NonNullable<Awaited<ReturnType<Prisma['artifact']['findFirst']>>> & {
  code: string
  divisions: { division: { code: string } }[]
  versions: {
    id: string
    versionNo: number
    status: string
    title: string
    approvedAt: Date | null
    needsReviewSince: Date | null
    updatedAt: Date
    participants: { userId: string }[]
    complianceVersion: {
      selfSubmittedAt: Date | null
      rate: number | null
      grade: 'compliant' | 'partial' | 'noncompliant' | null
      lineVersionId: string
      approvedAt: Date | null
    } | null
  }[]
  complianceAssessment: {
    artifactId: string
    systemId: string
    discardedAt: Date | null
    assessorId: string
    selfCheckerId: string | null
    system: { id: string; name: string; mergedInto: { id: string; name: string } | null }
    campaign: { id: string; name: string; dueOn: Date } | null
    actions: { status: ActionStatus; dueOn: Date }[]
    exceptions: { versionId: string }[]
  } | null
}

const day = (d: Date): string => d.toISOString().slice(0, 10)

/**
 * 평가 읽기 모양(US7, FR-040~FR-042, research C15·C20). 영업은 결재 요청 이후 평가의 진행 모양(AssessmentProgress)만 받는다.
 */
@Injectable()
export class AssessmentViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(ReviewEvidence) private readonly evidence: ReviewEvidence,
    @Inject(Grounds) private readonly grounds: Grounds,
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
    const requested = source.versions.some((v) =>
      ['in_review', 'approved', 'waived', 'rejected', 'superseded'].includes(v.status),
    )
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
    const today = kstToday()
    return sources.flatMap((s) => {
      const version = s.versions.at(-1)
      const a = s.complianceAssessment
      if (!version || !a) return []
      const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
      const line = version.complianceVersion ? lines.get(version.complianceVersion.lineVersionId) : undefined
      const last = requests.filter((r) => r.versionId === version.id && r.kind === 'approve').at(-1)
      const stages = stagesOf(line?.stages ?? [], last, users).map(({ comment, ...stage }) =>
        options.comments ? { ...stage, comment } : stage,
      )
      const stage = stageOf({
        discardedAt: a.discardedAt,
        artifact: { latestVersionNo: version.versionNo, versions: s.versions },
      })
      const done = ['approved', 'waived', 'superseded'].includes(stage) || approved !== undefined
      const system = a.system.mergedInto ?? a.system
      return [
        {
          code: s.code,
          title: approved?.title ?? version.title,
          versionNo: version.versionNo,
          system: {
            id: system.id,
            name: system.name,
            division: s.divisions[0]?.division.code ?? '',
            originalName: a.system.mergedInto ? a.system.name : null,
          },
          campaign: a.campaign
            ? { id: a.campaign.id, name: a.campaign.name, dueOn: day(a.campaign.dueOn) }
            : null,
          stage,
          currentStage: stages.find((st) => st.decision === 'pending')?.order ?? null,
          stageCount: stages.length,
          stages,
          rate: approved?.complianceVersion?.rate ?? null,
          grade: approved?.complianceVersion?.grade ?? null,
          exceptionCount: approved ? a.exceptions.filter((e) => e.versionId === approved.id).length : 0,
          needsReview: s.versions.some((v) => v.needsReviewSince !== null && v.approvedAt !== null),
          overdue: !done && a.campaign !== null && day(a.campaign.dueOn) < today,
          actionCounts: {
            open: a.actions.filter((x) => x.status !== 'closed').length,
            total: a.actions.length,
          },
          actionsDone: remediated(a.actions.map((x) => x.status)),
          updatedAt: version.updatedAt.toISOString(),
        },
      ]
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
    const division = artifact.snapshot.divisionCodes[0] as DivisionCode
    const users = await this.reader.users([row.assessorId, row.selfCheckerId])
    const latest = versions.at(-1)
    const active = artifact.snapshot.lifecycle === 'active'
    const requests = await this.reviews.requests(versions.map((v) => v.id))
    const approverIds = new Set(
      requests
        .filter((r) => r.kind === 'approve' && (r.status === 'open' || r.status === 'approved'))
        .flatMap((r) => r.reviewers.filter((v) => v.stage !== null && !v.removedAt).map((v) => v.userId)),
    )
    const assessment = await this.store.get(row.artifactId)
    if (!assessment) throw new DomainError('not-found', '평가 없음')
    const editable = active && latest !== undefined && EDITABLE.includes(latest.status) && !latest.approvedAt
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
      permissions: {
        selfCheck: editable && canSelfCheck(actor, assessment, division),
        judge: editable && canJudge(actor, division),
        request: editable && canJudge(actor, division),
        manageRequest: active && latest?.status === 'in_review' && canJudge(actor, division),
        decide: progress.stages.some((s) => s.decision === 'pending' && s.reviewer?.id === actor.userId),
        addAction:
          active &&
          ((latest?.status === 'draft' && canJudge(actor, division)) ||
            (approverIds.has(actor.userId) &&
              (latest?.status === 'in_review' || artifact.approved !== null))),
        revise:
          active &&
          artifact.approved !== null &&
          latest?.versionNo === artifact.snapshot.approvedVersionNo &&
          canJudge(actor, division),
        discard:
          active &&
          !artifact.approved &&
          latest?.status !== 'in_review' &&
          isDivisionArchitect(actor, division),
        reassign: active && canReassign(actor, division),
        clearNeedsReview: isDivisionArchitect(actor, division),
        export: actor.active && (hasRole(actor, 'admin') || hasRole(actor, 'architect')),
      },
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
    const templateItem = new Map(templateVersion.items.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const techIds = [
      ...body.technologies.map((t) => t.technologyId),
      ...body.removedTechnologies.map((t) => t.technologyId),
      ...body.baselineItems.map((b) => b.technologyId),
    ]
    const techs = await this.db.client.technology.findMany({
      where: { id: { in: techIds } },
      select: { id: true, name: true },
    })
    const techName = new Map(techs.map((t) => [t.id, t.name]))
    const allRefs = body.items.flatMap((i) => [...i.self.citations, ...i.judgment.citations])
    const resolved = await this.evidence.resolve(allRefs)
    const citationView = (c: CitationRef) => {
      const r = resolved.get(evidenceLabel(c))
      return {
        ...c,
        label: evidenceLabel(c),
        title: r?.title ?? null,
        retired: r?.retired ?? true,
        currentStatus: r?.status ?? null,
        answer: r?.answer ?? null,
        severity: r?.severity ?? null,
      }
    }
    const items = await Promise.all(
      body.items.map(async (item) => {
        const baseline = isBaselineKey(item.key) ? baselineOf.get(item.key) : undefined
        const t = isBaselineKey(item.key) ? undefined : templateItem.get(keyNo(item.key))
        const groundRefs = baseline
          ? [parseGroundCitation(baseline.citation)].filter((g) => g !== null)
          : (t?.grounds ?? [])
        const grounds = await this.grounds.views(groundRefs)
        const r = rule(item.key)
        return {
          key: item.key,
          kind: baseline ? ('baseline' as const) : ('template' as const),
          question: baseline
            ? `${techName.get(baseline.technologyId) ?? '기술'}: ${baseline.level === 'prohibited' ? '금지' : '퇴출 예정'} 기술 사용`
            : (t?.question ?? ''),
          guide: t?.guide ?? null,
          required: r.required,
          evidenceRequired: r.evidenceRequired,
          area: t?.area ?? null,
          grounds,
          technology: baseline
            ? { id: baseline.technologyId, name: techName.get(baseline.technologyId) ?? '' }
            : null,
          level: baseline?.level ?? null,
          versionLabel: baseline?.versionLabel ?? null,
          adrCandidate: baseline?.adrCandidate ?? null,
          self: { ...item.self, citations: item.self.citations.map(citationView) },
          judgment: { ...item.judgment, citations: item.judgment.citations.map(citationView) },
          exception: item.exception,
          differs: differs(item.self.answer, item.judgment.value),
          groundChanged: grounds.some((g) => g.retired),
          prefill: item.prefill ?? null,
        }
      }),
    )
    const score = meta.approvedAt
      ? {
          rate: meta.rate,
          grade: meta.grade,
          counts: meta.counts ?? scoreOfBody(body, rule, templateVersion.passThreshold).counts,
        }
      : scoreOfBody(body, rule, templateVersion.passThreshold)
    const openRequest = await this.reviews.openRequest(version.id)
    const status = version.status
    const editableStatus =
      EDITABLE.includes(status) &&
      !version.approvedAt &&
      !openRequest &&
      artifact.snapshot.lifecycle === 'active'
    const submitter = meta.selfSubmittedBy
      ? await this.reader.users([meta.selfSubmittedBy])
      : new Map<string, UserRefView>()
    return {
      code,
      versionNo,
      status,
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
      score: { ...score, passThreshold: templateVersion.passThreshold },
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
      const expiresOn = r.expiresOn ? day(r.expiresOn) : null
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
    return (REQUESTED_STAGES as readonly string[]).includes(stage)
  }
}

export function scoreOfBody(body: CmpBody, rule: (key: string) => { required: boolean }, threshold: number) {
  return scoreOf(
    body.items.map((i) => ({ key: i.key, value: i.judgment.value })),
    { requiredKeys: new Set(body.items.filter((i) => rule(i.key).required).map((i) => i.key)), threshold },
  )
}

export function stagesOf(
  stages: readonly { order: number; name: string; area: string | null }[],
  request: ReviewRequestRow | undefined,
  users: Map<string, UserRefView>,
) {
  const reviewers = request?.reviewers.filter((r) => r.stage !== null && !r.removedAt) ?? []
  const open = request?.status === 'open'
  const pending = reviewers.filter((r) => r.decision === 'pending').map((r) => r.stage ?? 0)
  const current = open && pending.length > 0 ? Math.min(...pending) : null
  return stages.map((stage) => {
    const r = reviewers.find((x) => x.stage === stage.order)
    const decision: 'approved' | 'rejected' | 'pending' | 'waiting' =
      r?.decision === 'approved' || r?.decision === 'rejected'
        ? r.decision
        : open && stage.order === current
          ? 'pending'
          : 'waiting'
    return {
      order: stage.order,
      name: stage.name,
      area: stage.area,
      reviewer: r ? userRef(users, r.userId) : null,
      decision,
      decidedAt: r?.decidedAt?.toISOString() ?? null,
      comment: r?.comment ?? null,
    }
  })
}
