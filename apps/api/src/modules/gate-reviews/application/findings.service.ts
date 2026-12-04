import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstDayEnd, kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, userRef } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  checkFinding,
  type FindingAction,
  type FindingEventKind,
  type FindingInput,
  isOpenStatus,
  transition,
} from '../domain/finding.js'
import { resultAfterFindings } from '../domain/result.js'
import { type Link, linkSchema, parseBody } from '../domain/rev-body.js'
import type { GroundRef } from '../domain/templates.js'
import { stageApproverIds } from './approvers.js'
import { Citations } from './citations.js'
import { FINDING_STORE, type FindingRow, type FindingStore } from './finding.store.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

export const REV_FINDING_ASSIGNED = 'rev_finding_assigned'
export const REV_FINDING_RESOLVED = 'rev_finding_resolved'
export const REV_FINDING_REOPENED = 'rev_finding_reopened'
export const REV_FINDING_DUE = 'rev_finding_due'
export const REV_AUTO_PASSED = 'rev_auto_passed'

export interface FindingDraft extends FindingInput {
  grounds?: GroundRef[] | undefined
  checklistItemNos?: number[] | undefined
  assigneeId: string
}

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>

export const findingLink = (code: string, no: number): string => webLinks.finding(code, no)
const dueAtOf = (dueOn: Date | null) => (dueOn ? kstDayEnd(dueOn) : null)

/**
 * 지적사항(US4, FR-022~FR-026). 리뷰 버전과 별개로 리뷰에 속하고, 승인 뒤에도 조치·종결이 이어진다.
 * 조건부 통과 리뷰는 마지막 열린 지적사항이 닫히는 같은 트랜잭션에서 통과가 된다(SC-006).
 */
@Injectable()
export class FindingsService {
  constructor(
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Citations) private readonly citations: Citations,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list(actor: Subject, code: string) {
    const loaded = await this.reader.visible(actor, code)
    const review = await this.reviewOf(loaded)
    return this.views(await this.findings.list(review.artifactId))
  }

  /** 조치 담당자 후보(FR-022): 그 리뷰 부문의 활성 수행팀·아키텍트. 공통 부문이면 모든 부문 */
  async assigneeCandidates(actor: Subject, code: string) {
    const loaded = await this.reader.visible(actor, code)
    await this.reviewOf(loaded)
    const division = loaded.artifact.snapshot.divisionCodes[0]
    const rows = await this.db.client.roleAssignment.findMany({
      where: {
        role: { in: ['delivery', 'architect'] },
        revokedAt: null,
        user: { status: 'active' },
        ...(division && division !== 'COMMON' ? { division: { code: division } } : {}),
      },
      select: { userId: true, user: { select: { name: true } } },
      orderBy: [{ user: { name: 'asc' } }],
    })
    return [...new Map(rows.map((r) => [r.userId, { id: r.userId, name: r.user.name }])).values()]
  }

  async create(actor: Subject, code: string, input: FindingDraft) {
    return this.db.transaction(async () => {
      const loaded = await this.reader.visible(actor, code)
      const review = await this.reviewOf(loaded)
      const { artifact } = loaded
      const reviewing = artifact.latest.status === 'in_review'
      if (!reviewing && !artifact.approved)
        throw new DomainError('conflict', '지적사항은 결재 중이거나 승인된 리뷰에만 남길 수 있음')
      if (!(await this.approverIds(loaded)).has(actor.userId))
        throw new DomainError('forbidden', '이 리뷰의 결재자만 지적사항을 남길 수 있음')
      const fields = checkFinding(input)
      const grounds = await this.citations.check('grounds', input.grounds ?? [])
      const itemNos = await this.checkItemNos(loaded, input.checklistItemNos ?? [])
      await this.requireAssignee(code, input.assigneeId)
      const finding = await this.findings.create({
        reviewId: review.artifactId,
        no: await this.store.takeFindingNo(review.artifactId),
        ...fields,
        grounds,
        checklistItemNos: itemNos,
        assigneeId: input.assigneeId,
        createdBy: actor.userId,
      })
      await this.findings.addEvent({
        findingId: finding.id,
        kind: 'created',
        actorId: actor.userId,
        note: null,
        evidence: [],
      })
      await this.assign(code, artifact.snapshot.id, finding)
      await this.record('review_finding.created', code, finding)
      return (await this.views([finding]))[0]
    })
  }

  /** 열린 지적사항 고치기(지적자·결재자): 내용·심각도·근거·담당자·기한 */
  async update(actor: Subject, code: string, no: number, input: Partial<FindingDraft>) {
    return this.db.transaction(async () => {
      const loaded = await this.reader.visible(actor, code)
      const review = await this.reviewOf(loaded)
      const before = await this.require(review.artifactId, no)
      const approvers = await this.approverIds(loaded)
      if (before.createdBy !== actor.userId && !approvers.has(actor.userId))
        throw new DomainError('forbidden', '지적한 사람이나 결재자만 고칠 수 있음')
      if (before.status !== 'open') throw new DomainError('conflict', '열린 지적사항만 고칠 수 있음')
      const fields = checkFinding({
        title: input.title ?? before.title,
        body: input.body ?? before.body,
        severity: input.severity ?? before.severity,
        dueOn: input.dueOn !== undefined ? input.dueOn : before.dueOn?.toISOString().slice(0, 10),
      })
      const grounds = input.grounds
        ? await this.citations.check('grounds', input.grounds, before.grounds)
        : before.grounds
      const itemNos = input.checklistItemNos
        ? await this.checkItemNos(loaded, input.checklistItemNos)
        : before.checklistItemNos
      const reassigned = input.assigneeId !== undefined && input.assigneeId !== before.assigneeId
      if (reassigned) await this.requireAssignee(code, input.assigneeId ?? '')
      const finding = await this.findings.update(before.id, {
        ...fields,
        grounds,
        checklistItemNos: itemNos,
        assigneeId: input.assigneeId ?? before.assigneeId,
      })
      await this.findings.addEvent({
        findingId: finding.id,
        kind: reassigned ? 'reassigned' : 'updated',
        actorId: actor.userId,
        note: null,
        evidence: [],
      })
      if (reassigned || fields.dueOn?.getTime() !== before.dueOn?.getTime()) {
        await this.inbox.completeWorkItems({ kind: REV_FINDING_ASSIGNED, link: findingLink(code, no) })
        await this.assign(code, loaded.artifact.snapshot.id, finding)
      }
      await this.record('review_finding.updated', code, finding, before)
      return (await this.views([finding]))[0]
    })
  }

  /** 조치함·종결·다시 열기·수용(FR-023), 자동 통과(FR-025) */
  async transition(
    actor: Subject,
    code: string,
    no: number,
    input: { action: FindingAction; note?: string | undefined; evidence?: Link[] | undefined },
  ) {
    return this.db.transaction(async () => {
      const loaded = await this.reader.visible(actor, code)
      const review = await this.reviewOf(loaded)
      const before = await this.require(review.artifactId, no)
      const approvers = await this.approverIds(loaded)
      const next = transition(
        before.status,
        input.action,
        {
          isAssignee: before.assigneeId === actor.userId,
          isCreator: before.createdBy === actor.userId,
          isReviewer: approvers.has(actor.userId),
        },
        input.note,
      )
      const evidence = linkSchema
        .array()
        .max(5)
        .parse(input.action === 'resolve' ? (input.evidence ?? []) : [])
      const finding = await this.findings.update(before.id, { status: next.status })
      await this.findings.addEvent({
        findingId: finding.id,
        kind: next.kind,
        actorId: actor.userId,
        note: next.note,
        evidence,
      })
      await this.handOff(code, loaded.artifact.snapshot.id, finding, next.kind)
      await this.record(`review_finding.${next.kind}`, code, finding, before)
      const reviewResult = await this.settleResult(code, review.artifactId, loaded.artifact.snapshot.ownerId)
      return { ...(await this.views([finding]))[0], reviewResult }
    })
  }

  /** 전이 뒤 할 일: 이전 할 일을 닫고 조치함은 지적자에게, 다시 열림은 담당자에게 넘긴다 */
  private async handOff(code: string, artifactId: string, finding: FindingRow, kind: FindingEventKind) {
    const link = findingLink(code, finding.no)
    for (const done of [REV_FINDING_ASSIGNED, REV_FINDING_RESOLVED, REV_FINDING_REOPENED])
      await this.inbox.completeWorkItems({ kind: done, link })
    if (kind === 'resolved')
      await this.inbox.assign({
        assigneeId: finding.createdBy,
        kind: REV_FINDING_RESOLVED,
        sourceArtifactId: artifactId,
        reason: '지적사항 조치 확인 요청',
        title: `${code} F-${finding.no} 조치가 올라왔습니다: ${finding.title}`,
        link,
      })
    if (kind === 'reopened')
      await this.inbox.assign({
        assigneeId: finding.assigneeId,
        kind: REV_FINDING_REOPENED,
        sourceArtifactId: artifactId,
        reason: '지적사항이 다시 열림',
        title: `${code} F-${finding.no} 지적사항이 다시 열렸습니다: ${finding.title}`,
        link,
        dueAt: dueAtOf(finding.dueOn),
      })
  }

  /** 조건부 통과 → 통과(FR-025). 지적사항 전이와 같은 트랜잭션 */
  private async settleResult(code: string, artifactId: string, ownerId: string) {
    const review = await this.store.review(artifactId)
    if (!review) return null
    const open = (await this.findings.list(artifactId)).filter((f) => isOpenStatus(f.status)).length
    const next = resultAfterFindings(review.result, open)
    if (next === review.result || next === null) return review.result
    await this.store.setResult(artifactId, next, new Date())
    await this.audit.record({
      action: 'review.result_auto_passed',
      targetType: 'artifact',
      targetId: code,
      before: { result: review.result },
      after: { result: next },
    })
    await this.inbox.notify({
      recipientId: ownerId,
      kind: REV_AUTO_PASSED,
      title: `${code} 지적사항이 모두 닫혀 통과로 바뀌었습니다`,
      link: webLinks.artifact('REV', code),
    })
    return next
  }

  async approverIds(loaded: Loaded): Promise<Set<string>> {
    const ids = [
      loaded.artifact.latest.id,
      ...(loaded.artifact.approved ? [loaded.artifact.approved.id] : []),
    ]
    return stageApproverIds(await this.reviews.requests([...new Set(ids)]))
  }

  private async views(rows: readonly FindingRow[]) {
    const events = await this.findings.events(rows.map((r) => r.id))
    const userIds = [
      ...new Set([...rows.flatMap((r) => [r.assigneeId, r.createdBy]), ...events.map((e) => e.actorId)]),
    ]
    const users = new Map(
      (
        await this.db.client.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, status: true },
        })
      ).map((u) => [u.id, { id: u.id, name: u.name, active: u.status === 'active' }]),
    )
    // 기한은 KST 날짜다(00~09시 KST에 UTC 날짜를 쓰면 하루 늦게 초과로 바뀐다)
    const today = new Date(`${kstToday()}T00:00:00.000Z`)
    return Promise.all(
      rows.map(async (r) => ({
        no: r.no,
        title: r.title,
        body: r.body,
        severity: r.severity,
        status: r.status,
        grounds: await this.citations.views(r.grounds),
        checklistItemNos: r.checklistItemNos,
        assignee: userRef(users, r.assigneeId),
        dueOn: isoDay(r.dueOn),
        overdue: Boolean(r.dueOn && isOpenStatus(r.status) && r.dueOn < today),
        createdBy: userRef(users, r.createdBy),
        createdAt: r.createdAt.toISOString(),
        events: events
          .filter((e) => e.findingId === r.id)
          .map((e) => ({
            kind: e.kind,
            actor: userRef(users, e.actorId),
            note: e.note,
            evidence: e.evidence,
            at: e.at.toISOString(),
          })),
      })),
    )
  }

  private async reviewOf(loaded: Loaded) {
    if (loaded.artifact.snapshot.type !== 'REV') throw new DomainError('not-found', '리뷰 없음')
    const review = await this.store.review(loaded.artifact.snapshot.id)
    if (!review) throw new DomainError('not-found', '리뷰 없음')
    return review
  }

  private async require(reviewId: string, no: number): Promise<FindingRow> {
    const finding = await this.findings.get(reviewId, no)
    if (!finding) throw new DomainError('not-found', '지적사항 없음')
    return finding
  }

  /** 관련 체크리스트 항목은 리뷰 최신 버전에 고정된 체크리스트의 항목만 */
  private async checkItemNos(loaded: Loaded, nos: readonly number[]): Promise<number[]> {
    const body = parseBody(loaded.artifact.latest.body)
    const checklist = await this.gates.checklist(body.templates.checklistVersionId)
    const known = new Set(checklist?.items.map((i) => i.no) ?? [])
    const unique = [...new Set(nos)]
    if (unique.some((n) => !known.has(n)))
      throw new DomainError('validation', '체크리스트에 없는 항목', {
        errors: [{ field: 'checklistItemNos', message: '이 리뷰 체크리스트에 없는 항목입니다' }],
      })
    return unique.sort((a, b) => a - b)
  }

  /** 담당자: 그 리뷰를 볼 수 있는 수행팀·아키텍트 */
  private async requireAssignee(code: string, userId: string): Promise<void> {
    const subject = await this.subjects.load(userId)
    const visible = subject ? await orNullIfMissing(this.reader.visible(subject, code)) : null
    const division = visible?.artifact.snapshot.divisionCodes[0]
    const eligible =
      subject?.active &&
      visible &&
      subject.assignments.some(
        (a) =>
          (a.role === 'delivery' || a.role === 'architect') &&
          (a.divisionCode === division || division === 'COMMON'),
      )
    if (!eligible)
      throw new DomainError('validation', '담당자 오류', {
        errors: [
          { field: 'assigneeId', message: '이 리뷰를 볼 수 있는 수행팀·아키텍트만 담당자가 될 수 있습니다' },
        ],
      })
  }

  private assign(code: string, artifactId: string, finding: FindingRow) {
    return this.inbox.assign({
      assigneeId: finding.assigneeId,
      kind: REV_FINDING_ASSIGNED,
      sourceArtifactId: artifactId,
      reason: `지적사항 조치(${finding.severity})`,
      title: `${code} F-${finding.no} 지적사항이 배정되었습니다: ${finding.title}`,
      link: findingLink(code, finding.no),
      dueAt: dueAtOf(finding.dueOn),
    })
  }

  private record(action: string, code: string, after: FindingRow, before?: FindingRow) {
    const shape = (f: FindingRow) => ({
      no: f.no,
      title: f.title,
      severity: f.severity,
      status: f.status,
      assigneeId: f.assigneeId,
      dueOn: isoDay(f.dueOn),
    })
    return this.audit.record({
      action,
      targetType: 'artifact',
      targetId: code,
      ...(before ? { before: shape(before) } : {}),
      after: shape(after),
    })
  }
}
