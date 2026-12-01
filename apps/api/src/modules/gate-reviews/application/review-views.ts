import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { authorize, type DivisionCode, hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactReader,
  etagOf,
  formatCitation,
  userRef,
  type UserRefView,
  projectRefOf,
  projectSelect,
} from '../../artifacts/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'
import { isOpenStatus } from '../domain/finding.js'
import { pendingPreviousGates } from '../domain/gate-order.js'
import { answerSummary, parseBody } from '../domain/rev-body.js'
import { canCreateReview, isDivisionArchitect, seesDivision, seesProgressOnly } from './access.js'
import { Citations } from './citations.js'
import { CyclesService, REQUESTED_STATUSES } from './cycles.service.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { ReviewWriter } from './review-writer.js'

/** 진행 표시에 필요한 리뷰 한 건(목록·상세·게이트 현황 공용) */
export const progressInclude = {
  divisions: { select: { division: { select: { code: true } } } },
  project: { select: projectSelect },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      id: true,
      versionNo: true,
      status: true,
      title: true,
      body: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
    },
  },
  review: {
    select: {
      artifactId: true,
      result: true,
      discardedAt: true,
      system: { select: { id: true, name: true } },
      cycle: { select: { id: true, systemId: true, name: true, startsOn: true, endsOn: true, status: true } },
      gate: { select: { id: true, name: true } },
      findings: { select: { status: true, severity: true } },
    },
  },
} as const

export interface ProgressSource {
  id: string
  code: string
  authorId: string
  ownerId: string
  approvedVersionNo: number | null
  divisions: { division: { code: string } }[]
  project: {
    id: string
    code: string
    name: string
    status: 'active' | 'closed'
    division: { code: string }
  } | null
  versions: {
    id: string
    versionNo: number
    status: string
    title: string
    body: unknown
    approvedAt: Date | null
    needsReviewSince: Date | null
    updatedAt: Date
    participants: { userId: string }[]
  }[]
  review: {
    artifactId: string
    result: 'pass' | 'conditional' | null
    discardedAt: Date | null
    system: { id: string; name: string }
    cycle: {
      id: string
      systemId: string
      name: string
      startsOn: Date | null
      endsOn: Date | null
      status: 'open' | 'closed'
    }
    gate: { id: string; name: string }
    findings: { status: 'open' | 'resolved' | 'closed' | 'accepted'; severity: 'high' | 'medium' | 'low' }[]
  } | null
}

const date = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null

/**
 * 리뷰 읽기 화면(US5, FR-030~FR-034). 영업(그 부문에서 영업 역할만)은 진행 모양(ReviewProgress)만 받는다(FR-031, R8).
 */
@Injectable()
export class ReviewViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ReviewWriter) private readonly writer: ReviewWriter,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(CyclesService) private readonly cycles: CyclesService,
    @Inject(Citations) private readonly citations: Citations,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 사용자가 이 리뷰를 어떻게 볼 수 있는지: full(전체) · progress(진행만) · null(안 보임) */
  access(actor: Subject, source: ProgressSource): 'full' | 'progress' | null {
    const divisions = source.divisions.map((d) => d.division.code as DivisionCode)
    const full = source.versions.some((v) =>
      authorize(actor, 'artifact.read', {
        type: 'REV',
        architectArea: null,
        divisionCodes: divisions,
        authorId: source.authorId,
        ownerId: source.ownerId,
        participantIds: v.participants.map((p) => p.userId),
        approved: v.approvedAt !== null,
      }),
    )
    if (full) return 'full'
    const division = divisions[0]
    const requested = source.versions.some((v) =>
      (REQUESTED_STATUSES as readonly string[]).includes(v.status),
    )
    return division && requested && !source.review?.discardedAt && seesProgressOnly(actor, division)
      ? 'progress'
      : null
  }

  async sources(where: { id?: { in: string[] }; code?: string }): Promise<ProgressSource[]> {
    return this.db.client.artifact.findMany({
      where: { type: 'REV', ...where },
      select: {
        id: true,
        code: true,
        authorId: true,
        ownerId: true,
        approvedVersionNo: true,
        ...progressInclude,
      },
    })
  }

  /** 진행 모양(목록 줄·영업 상세·게이트 현황) */
  async progress(sources: readonly ProgressSource[], options: { comments?: boolean } = {}) {
    const latest = sources.flatMap((s) => {
      const last = s.versions.at(-1)
      return last ? [last] : []
    })
    const requests = await this.reviews.requests(latest.map((v) => v.id))
    const lineIds = [...new Set(latest.map((v) => parseBody(v.body).templates.approvalLineVersionId))]
    const lines = new Map(
      (await Promise.all(lineIds.map((id) => this.gates.line(id)))).flatMap((l) =>
        l ? [[l.id, l] as const] : [],
      ),
    )
    const users = await this.reader.users(requests.flatMap((r) => r.reviewers.map((v) => v.userId)))
    return sources.flatMap((s) => {
      const version = s.versions.at(-1)
      const review = s.review
      if (!version || !review) return []
      const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
      const line = lines.get(parseBody(version.body).templates.approvalLineVersionId)
      const last = requests.filter((r) => r.versionId === version.id && r.kind === 'approve').at(-1)
      const stages = this.stagesOf(line?.stages ?? [], last, users).map(({ comment, ...stage }) =>
        options.comments ? { ...stage, comment } : stage,
      )
      const open = review.findings.filter((f) => isOpenStatus(f.status))
      return [
        {
          code: s.code,
          title: approved?.title ?? version.title,
          versionNo: version.versionNo,
          system: {
            id: review.system.id,
            name: review.system.name,
            division: s.divisions[0]?.division.code ?? '',
          },
          cycle: {
            ...review.cycle,
            startsOn: date(review.cycle.startsOn),
            endsOn: date(review.cycle.endsOn),
          },
          gate: review.gate,
          project: projectRefOf(s.project),
          status: review.discardedAt ? 'discarded' : version.status,
          currentStage: stages.find((st) => st.decision === 'pending')?.order ?? null,
          stageCount: stages.length,
          stages,
          result: review.result,
          needsReview: s.versions.some((v) => v.needsReviewSince !== null && v.approvedAt !== null),
          findingCounts: {
            open: {
              high: open.filter((f) => f.severity === 'high').length,
              medium: open.filter((f) => f.severity === 'medium').length,
              low: open.filter((f) => f.severity === 'low').length,
            },
            total: review.findings.length,
          },
          updatedAt: version.updatedAt.toISOString(),
        },
      ]
    })
  }

  /** 상세(FR-032). 영업은 진행 모양 */
  async detail(actor: Subject, code: string) {
    const [source] = await this.sources({ code })
    if (!source) throw new DomainError('not-found', '리뷰 없음')
    const access = this.access(actor, source)
    if (!access) throw new DomainError('not-found', '리뷰 없음')
    // 결재 의견은 전체 열람자에게만(영업 진행 모양엔 리뷰 내용 없음, SC-007)
    const [progress] = await this.progress([source], { comments: access === 'full' })
    if (access === 'progress') return { ...progress, kind: 'progress' as const }
    const { artifact, versions } = await this.reader.visible(actor, code)
    const shown = versions.find((v) => v.versionNo === artifact.snapshot.approvedVersionNo) ?? versions.at(-1)
    if (!shown) throw new DomainError('not-found', '리뷰 없음')
    const users = await this.reader.users([artifact.snapshot.ownerId])
    const division = artifact.snapshot.divisionCodes[0] as DivisionCode
    const editable = this.writer.canEdit(actor, artifact) && artifact.snapshot.lifecycle === 'active'
    const latest = versions.at(-1)
    const approverIds = new Set(
      (await this.reviews.requests(versions.map((v) => v.id)))
        .filter((r) => r.kind === 'approve' && (r.status === 'open' || r.status === 'approved'))
        .flatMap((r) => r.reviewers.filter((v) => v.stage !== null && !v.removedAt).map((v) => v.userId)),
    )
    return {
      ...progress,
      kind: 'detail' as const,
      owner: userRef(users, artifact.snapshot.ownerId),
      version: await this.versionView(actor, code, shown.versionNo),
      versions: versions.map((v) => ({
        versionNo: v.versionNo,
        status: v.status,
        approvedAt: v.approvedAt?.toISOString() ?? null,
      })),
      permissions: {
        edit: editable && latest !== undefined && ['draft', 'rejected'].includes(latest.status),
        request: editable && latest !== undefined && ['draft', 'rejected'].includes(latest.status),
        manageRequest: editable && latest?.status === 'in_review',
        decide:
          progress?.stages.some((s) => s.decision === 'pending' && s.reviewer?.id === actor.userId) ?? false,
        addFinding:
          approverIds.has(actor.userId) && (latest?.status === 'in_review' || artifact.approved !== null),
        revise:
          artifact.approved !== null &&
          latest?.versionNo === artifact.snapshot.approvedVersionNo &&
          (isDivisionArchitect(actor, division) || canCreateReview(actor, division)),
        discard:
          !artifact.approved &&
          artifact.snapshot.lifecycle === 'active' &&
          isDivisionArchitect(actor, division),
        clearNeedsReview: isDivisionArchitect(actor, division),
        // 댓글(최신 버전): 확정 전 버전에만, 작성자·담당자·편집자·결재자·부문 아키텍트(REV 댓글 정책과 같음)
        comment:
          latest !== undefined &&
          latest.approvedAt === null &&
          ['draft', 'in_review', 'rejected'].includes(latest.status) &&
          (editable ||
            approverIds.has(actor.userId) ||
            artifact.snapshot.ownerId === actor.userId ||
            isDivisionArchitect(actor, division)),
        export: actor.active && (hasRole(actor, 'admin') || hasRole(actor, 'architect')),
      },
    }
  }

  /** 버전 하나(FR-032): 본문·근거·기술·고정 체크리스트·결재선 틀·응답 요약 */
  async versionView(actor: Subject, code: string, versionNo: number) {
    const { artifact, version } = await this.writer.load(actor, code, versionNo)
    const body = parseBody(version.body)
    const refs = await this.writer.groundsOf(version.id)
    const [checklist, line, grounds, technologies, causes] = await Promise.all([
      this.gates.checklist(body.templates.checklistVersionId),
      this.gates.line(body.templates.approvalLineVersionId),
      this.citations.views(refs),
      this.db.client.technology.findMany({
        where: { id: { in: body.technologyIds } },
        select: { id: true, name: true },
      }),
      version.needsReviewSince ? this.citations.causes(refs) : Promise.resolve([]),
    ])
    if (!checklist || !line) throw new DomainError('not-found', '템플릿 없음')
    const byId = new Map(technologies.map((t) => [t.id, t]))
    return {
      code,
      versionNo,
      status: version.status,
      title: version.title,
      body,
      grounds,
      technologies: body.technologyIds.flatMap((id) => {
        const tech = byId.get(id)
        return tech ? [tech] : []
      }),
      checklist: {
        ...checklist,
        createdAt: checklist.createdAt.toISOString(),
        items: await Promise.all(
          checklist.items.map(async (item) => {
            const itemGrounds = await this.citations.views(item.grounds)
            return { ...item, grounds: itemGrounds, groundChanged: itemGrounds.some((g) => g.retired) }
          }),
        ),
      },
      approvalLine: { ...line, createdAt: line.createdAt.toISOString() },
      answerSummary: answerSummary(body.answers),
      needsReviewSince: version.needsReviewSince?.toISOString() ?? null,
      needsReviewCauses: causes,
      etag: etagOf(version.lock),
      editable:
        this.writer.canEdit(actor, artifact) &&
        ['draft', 'rejected'].includes(version.status) &&
        !version.approvedAt &&
        artifact.snapshot.lifecycle === 'active',
    }
  }

  /** 회차 게이트 현황(FR-033): 사용 중 게이트 순서대로 */
  async gateStatus(actor: Subject, cycleId: string) {
    const cycle = await this.store.cycle(cycleId)
    if (!cycle) throw new DomainError('not-found', '회차 없음')
    const system = await this.cycles.requireSystem(cycle.systemId)
    if (!seesDivision(actor, system.divisionCode))
      throw new DomainError('forbidden', '이 부문 리뷰를 볼 권한 없음')
    const gates = await this.gates.gates()
    const rows = await this.db.client.review.findMany({ where: { cycleId }, select: { artifactId: true } })
    const sources = await this.sources({ id: { in: rows.map((r) => r.artifactId) } })
    const visible = sources.filter((s) => this.access(actor, s))
    const progress = await this.progress(visible)
    const passed = await this.store.passedGates(cycleId)
    return gates
      .filter((g) => g.active)
      .map((gate) => {
        const mine = progress.filter((p) => p.gate.id === gate.id)
        const review = mine.find((p) => p.status !== 'discarded') ?? mine[0] ?? null
        const waiting = pendingPreviousGates(gates, gate.id, passed).length > 0
        const state = !review
          ? 'not_requested'
          : review.status === 'discarded'
            ? 'discarded'
            : review.result
              ? review.result
              : review.status === 'in_review'
                ? 'in_review'
                : review.status === 'rejected'
                  ? 'rejected'
                  : waiting
                    ? 'waiting_previous'
                    : 'draft'
        return { gate: { id: gate.id, name: gate.name }, state, review }
      })
  }

  /** 버전 비교(FR-032): 설계 요약·응답·근거·기술 변경 */
  async compare(actor: Subject, code: string, from: number, to: number) {
    const [a, b] = await Promise.all([this.writer.load(actor, code, from), this.writer.load(actor, code, to)])
    const before = parseBody(a.version.body)
    const after = parseBody(b.version.body)
    const answerOf = (body: typeof before, no: number) => body.answers.find((x) => x.itemNo === no) ?? null
    const nos = [...new Set([...before.answers, ...after.answers].map((x) => x.itemNo))].sort((x, y) => x - y)
    const [gBefore, gAfter] = await Promise.all([
      this.writer.groundsOf(a.version.id),
      this.writer.groundsOf(b.version.id),
    ])
    const label = (g: { code: string; versionNo: number; itemNo?: number }) =>
      `${formatCitation(g.code, g.versionNo)}${g.itemNo ? ` #${g.itemNo}` : ''}`
    const lBefore = new Set(gBefore.map(label))
    const lAfter = new Set(gAfter.map(label))
    return {
      from,
      to,
      title: { before: a.version.title, after: b.version.title },
      summary: { before: before.summary, after: after.summary },
      answers: nos.flatMap((no) => {
        const x = answerOf(before, no)
        const y = answerOf(after, no)
        return JSON.stringify(x) === JSON.stringify(y) ? [] : [{ itemNo: no, before: x, after: y }]
      }),
      grounds: {
        added: [...lAfter].filter((g) => !lBefore.has(g)),
        removed: [...lBefore].filter((g) => !lAfter.has(g)),
      },
      technologies: {
        added: after.technologyIds.filter((id) => !before.technologyIds.includes(id)),
        removed: before.technologyIds.filter((id) => !after.technologyIds.includes(id)),
      },
    }
  }

  /** 반출(FR-038): 아키텍트·관리자, 감사 */
  async export(
    actor: Subject,
    code: string,
    versionNo: number,
  ): Promise<{ exportId: string; exportedAt: string; exporter: UserRefView }> {
    if (!actor.active || !(hasRole(actor, 'admin') || hasRole(actor, 'architect')))
      throw new DomainError('forbidden', '반출 권한 없음')
    await this.writer.load(actor, code, versionNo)
    const exportId = randomUUID()
    const exportedAt = new Date()
    await this.audit.record({
      action: 'rev.exported',
      targetType: 'export',
      targetId: exportId,
      after: { exportId, citation: formatCitation(code, versionNo) },
    })
    const users = await this.reader.users([actor.userId])
    return { exportId, exportedAt: exportedAt.toISOString(), exporter: userRef(users, actor.userId) }
  }

  private stagesOf(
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
      const decision =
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
}
