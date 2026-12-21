import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import {
  canExport,
  authorize,
  type DivisionCode,
  isRequestedStatus,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactReader,
  etagOf,
  formatCitation,
  isEditableVersion,
  userRef,
  type UserRefView,
} from '../../artifacts/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { pendingPreviousGates } from '../domain/gate-order.js'
import { gateStateOf } from '../domain/gate-state.js'
import { answerSummary, parseBody } from '../domain/rev-body.js'
import { stageApproverIds } from './approvers.js'
import { seesDivision, seesProgressOnly } from './access.js'
import { Citations } from './citations.js'
import { CyclesService } from './cycles.service.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { type ProgressSource, progressInclude, progressRow } from './review-progress.js'
import { reviewPermissions } from './review-permissions.js'
import { ReviewWriter } from './review-writer.js'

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
    const requested = source.versions.some((v) => isRequestedStatus(v.status))
    return division && requested && !source.review?.discardedAt && seesProgressOnly(actor, division)
      ? 'progress'
      : null
  }

  async sources(where: Prisma.ArtifactWhereInput): Promise<ProgressSource[]> {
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
      return [
        progressRow(s, version, review, {
          line: lines.get(parseBody(version.body).templates.approvalLineVersionId),
          request: requests.filter((r) => r.versionId === version.id && r.kind === 'approve').at(-1),
          users,
          comments: options.comments ?? false,
        }),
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
    const approverIds = stageApproverIds(await this.reviews.requests(versions.map((v) => v.id)))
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
      permissions: reviewPermissions({
        actor,
        division,
        editable,
        active: artifact.snapshot.lifecycle === 'active',
        approved: artifact.approved !== null,
        approvedVersionNo: artifact.snapshot.approvedVersionNo,
        ownerId: artifact.snapshot.ownerId,
        latest: versions.at(-1),
        approverIds,
        myTurn:
          progress?.stages.some((s) => s.decision === 'pending' && s.reviewer?.id === actor.userId) ?? false,
      }),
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
        isEditableVersion(version) &&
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
        const state = gateStateOf(review, waiting)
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
    if (!canExport(actor)) throw new DomainError('forbidden', '반출 권한 없음')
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
}
