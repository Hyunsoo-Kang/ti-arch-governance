import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { authorize, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, userRef } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  type ActionInput,
  type ActionMove,
  checkAction,
  checkActionLinks,
  isOverdueAction,
  moveAction,
  remediated,
} from '../domain/action.js'
import { ActionRepository, type ActionRow } from '../infrastructure/prisma-action.repository.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { canJudge } from './access.js'
import { CMP_ACTION_ASSIGNED, CMP_ACTION_DUE, CMP_ACTION_REOPENED, CMP_ACTION_RESOLVED } from './kinds.js'

/**
 * 시정 조치(US6, FR-034~FR-036, research C14). 버전에 묶지 않고 평가에 속한다. 점수는 바뀌지 않고 진행률만 바뀐다.
 */
@Injectable()
export class ActionsService {
  constructor(
    @Inject(ActionRepository) private readonly actions: ActionRepository,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  async list(actor: Subject, code: string) {
    const ctx = await this.load(actor, code)
    return this.views(code, await this.actions.list(ctx.assessmentId))
  }

  async get(actor: Subject, code: string, no: number) {
    const ctx = await this.load(actor, code)
    const [view] = await this.views(code, [await this.require(ctx.assessmentId, no)])
    if (!view) throw new DomainError('not-found', '시정 조치 없음')
    return view
  }

  /** 만들기(FR-034): 판정자는 초안에서, 결재자는 결재 중·승인 후. 관련 항목은 그 버전에서 미준수인 항목만 */
  async create(actor: Subject, code: string, input: ActionInput & { assigneeId: string }) {
    return this.db.transaction(async () => {
      const ctx = await this.load(actor, code)
      const latest = ctx.versions.at(-1)
      const approvers = await this.approvers(ctx.versionIds)
      const asJudge = latest?.status === 'draft' && canJudge(actor, ctx.division)
      const asReviewer =
        approvers.has(actor.userId) && (latest?.status === 'in_review' || ctx.artifact.approved !== null)
      if ((!asJudge && !asReviewer) || ctx.artifact.snapshot.lifecycle !== 'active')
        throw new DomainError('forbidden', '시정 조치를 만들 권한 없음')
      const source =
        latest?.status === 'draft' || latest?.status === 'in_review' ? latest : ctx.artifact.approved
      const checked = checkAction(input, this.noncompliantKeys(source?.body))
      await this.checkAssignee(input.assigneeId, ctx)
      const no = await this.store.takeActionNo(ctx.assessmentId)
      const row = await this.actions.create({
        assessmentId: ctx.assessmentId,
        no,
        title: checked.title,
        body: checked.body,
        itemKeys: checked.itemKeys,
        assigneeId: input.assigneeId,
        dueOn: new Date(`${checked.dueOn}T00:00:00.000Z`),
        createdBy: actor.userId,
      })
      await this.actions.addEvent({
        actionId: row.id,
        kind: 'created',
        actorId: actor.userId,
        note: null,
        links: [],
      })
      await this.assign(code, row, ctx.artifact.snapshot.id, CMP_ACTION_ASSIGNED, `시정 조치 A-${no} 담당`)
      await this.record('cmp_action.created', code, { no, title: row.title, itemKeys: row.itemKeys })
      const [view] = await this.views(code, [row])
      return view
    })
  }

  /** 고치기·담당자·기한 변경: 열림 상태에서 만든 사람·평가 담당 */
  async update(actor: Subject, code: string, no: number, input: ActionInput & { assigneeId: string }) {
    return this.db.transaction(async () => {
      const ctx = await this.load(actor, code)
      const before = await this.require(ctx.assessmentId, no)
      if (before.status !== 'open') throw new DomainError('conflict', '열린 시정 조치만 고칠 수 있음')
      if (before.createdBy !== actor.userId && ctx.assessorId !== actor.userId)
        throw new DomainError('forbidden', '만든 사람이나 평가 담당만 고칠 수 있음')
      const source = ctx.versions.at(-1)
      const keys = new Set([...this.noncompliantKeys(source?.body), ...before.itemKeys])
      const checked = checkAction(input, keys)
      if (input.assigneeId !== before.assigneeId) await this.checkAssignee(input.assigneeId, ctx)
      const row = await this.actions.update(before.id, {
        title: checked.title,
        body: checked.body,
        itemKeys: checked.itemKeys,
        assigneeId: input.assigneeId,
        dueOn: new Date(`${checked.dueOn}T00:00:00.000Z`),
        ...(checked.dueOn !== isoDay(before.dueOn) ? { remindedAt: null, overdueAt: null } : {}),
      })
      const reassigned = input.assigneeId !== before.assigneeId
      await this.actions.addEvent({
        actionId: row.id,
        kind: reassigned ? 'reassigned' : 'updated',
        actorId: actor.userId,
        note: null,
        links: [],
      })
      if (reassigned) {
        await this.inbox.completeWorkItems({
          kind: CMP_ACTION_ASSIGNED,
          sourceArtifactId: ctx.artifact.snapshot.id,
          assigneeId: before.assigneeId,
          link: webLinks.action(code, no),
        })
        await this.assign(code, row, ctx.artifact.snapshot.id, CMP_ACTION_ASSIGNED, `시정 조치 A-${no} 담당`)
      }
      await this.record('cmp_action.updated', code, { no, reassigned }, { title: before.title })
      const [view] = await this.views(code, [row])
      return view
    })
  }

  /** 조치함·종결·다시 열기(FR-035): 결과로 평가의 시정 완료 여부를 돌려준다 */
  async transition(
    actor: Subject,
    code: string,
    no: number,
    input: { action: ActionMove; note?: string | undefined; links?: unknown[] | undefined },
  ) {
    return this.db.transaction(async () => {
      const ctx = await this.load(actor, code)
      const before = await this.require(ctx.assessmentId, no)
      const approvers = await this.approvers(ctx.versionIds)
      const moved = moveAction(
        before.status,
        input.action,
        {
          isAssignee: before.assigneeId === actor.userId,
          isOverseer: ctx.assessorId === actor.userId || approvers.has(actor.userId),
        },
        input.note,
      )
      const links = checkActionLinks(input.links)
      const row = await this.actions.update(before.id, { status: moved.status })
      await this.actions.addEvent({
        actionId: row.id,
        kind: moved.kind,
        actorId: actor.userId,
        note: moved.note,
        links,
      })
      const artifactId = ctx.artifact.snapshot.id
      if (moved.kind === 'resolved') {
        for (const kind of [CMP_ACTION_ASSIGNED, CMP_ACTION_REOPENED, CMP_ACTION_DUE])
          await this.inbox.completeWorkItems({
            kind,
            sourceArtifactId: artifactId,
            assigneeId: actor.userId,
            link: webLinks.action(code, no),
          })
        await this.inbox.assign({
          assigneeId: ctx.assessorId,
          kind: CMP_ACTION_RESOLVED,
          sourceArtifactId: artifactId,
          reason: `시정 조치 A-${no} 확인 요청`,
          title: `${code} A-${no} ${row.title} 조치가 끝났습니다. 확인해 주세요`,
          link: webLinks.action(code, no),
        })
      } else if (moved.kind === 'reopened') {
        await this.inbox.completeWorkItems({
          kind: CMP_ACTION_RESOLVED,
          sourceArtifactId: artifactId,
          // 할 일은 조치마다 하나 — 같은 점검의 다른 조치 할 일까지 닫지 않게 조치 링크로 가린다
          link: webLinks.action(code, no),
        })
        await this.assign(
          code,
          row,
          artifactId,
          CMP_ACTION_REOPENED,
          `시정 조치 A-${no} 다시 열림: ${moved.note}`,
        )
      } else {
        await this.inbox.completeWorkItems({
          kind: CMP_ACTION_RESOLVED,
          sourceArtifactId: artifactId,
          // 할 일은 조치마다 하나 — 같은 점검의 다른 조치 할 일까지 닫지 않게 조치 링크로 가린다
          link: webLinks.action(code, no),
        })
      }
      await this.record(`cmp_action.${moved.kind}`, code, { no, note: moved.note })
      const all = await this.actions.list(ctx.assessmentId)
      const [view] = await this.views(code, [row])
      return { ...view, actionsDone: remediated(all.map((a) => a.status)) }
    })
  }

  private async load(actor: Subject, code: string) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '평가 없음')
    const row = await this.store.get(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', '평가 없음')
    return {
      artifact,
      versions,
      versionIds: versions.map((v) => v.id),
      assessmentId: artifact.snapshot.id,
      assessorId: row.assessorId,
      division: artifact.snapshot.divisionCodes[0] as DivisionCode,
      resource: {
        authorId: artifact.snapshot.authorId,
        ownerId: artifact.snapshot.ownerId,
        participantIds: [...new Set(versions.flatMap((v) => v.participantIds))],
        approved: artifact.approved !== null,
      },
    }
  }

  private async require(assessmentId: string, no: number): Promise<ActionRow> {
    const row = await this.actions.get(assessmentId, no)
    if (!row) throw new DomainError('not-found', '시정 조치 없음')
    return row
  }

  /** 이 평가 버전들의 단계 결재자(열린·승인된 요청) */
  private async approvers(versionIds: readonly string[]): Promise<Set<string>> {
    return new Set(
      (await this.reviews.requests(versionIds))
        .filter((r) => r.kind === 'approve' && (r.status === 'open' || r.status === 'approved'))
        .flatMap((r) => r.reviewers.filter((v) => !v.removedAt).map((v) => v.userId)),
    )
  }

  private noncompliantKeys(body: unknown): Set<string> {
    const items =
      (body as { items?: { key: string; judgment?: { value?: string | null } }[] } | undefined)?.items ?? []
    return new Set(items.filter((i) => i.judgment?.value === 'noncompliant').map((i) => i.key))
  }

  /** 담당자: 평가를 볼 수 있는 수행팀·아키텍트(data-model ComplianceAction.assigneeId) */
  private async checkAssignee(
    userId: string,
    ctx: Awaited<ReturnType<ActionsService['load']>>,
  ): Promise<void> {
    const subject = await this.subjects.load(userId)
    const role = subject?.assignments.some(
      (a) => (a.role === 'delivery' || a.role === 'architect') && a.divisionCode === ctx.division,
    )
    const sees =
      subject !== null &&
      authorize(subject, 'artifact.read', {
        type: 'CMP',
        architectArea: null,
        divisionCodes: [ctx.division],
        ...ctx.resource,
        approved: true,
      })
    if (!subject?.active || !role || !sees)
      throw new DomainError('validation', '담당자 오류', {
        errors: [
          {
            field: 'assigneeId',
            message: '이 평가를 볼 수 있는 그 부문 수행팀·아키텍트만 담당자로 지정할 수 있습니다',
          },
        ],
      })
  }

  private assign(code: string, row: ActionRow, artifactId: string, kind: string, reason: string) {
    return this.inbox.assign({
      assigneeId: row.assigneeId,
      kind,
      sourceArtifactId: artifactId,
      reason,
      title: `${code} A-${row.no} ${row.title} (기한 ${isoDay(row.dueOn)})`,
      link: webLinks.action(code, row.no),
      dueAt: row.dueOn,
    })
  }

  async views(code: string, rows: readonly ActionRow[]) {
    const events = await this.actions.events(rows.map((r) => r.id))
    const users = await this.reader.users([
      ...rows.flatMap((r) => [r.assigneeId, r.createdBy]),
      ...events.map((e) => e.actorId),
    ])
    const today = kstToday()
    const { artifact } = await this.reader.unchecked(code)
    const citation = formatCitation(
      code,
      artifact.snapshot.approvedVersionNo ?? artifact.snapshot.latestVersionNo,
    )
    return rows.map((r) => ({
      no: r.no,
      citation: `${citation} A-${r.no} ${r.title}`,
      title: r.title,
      body: r.body,
      itemKeys: r.itemKeys,
      status: r.status,
      assignee: userRef(users, r.assigneeId),
      dueOn: isoDay(r.dueOn),
      overdue: isOverdueAction(r.status, isoDay(r.dueOn), today),
      createdBy: userRef(users, r.createdBy),
      createdAt: r.createdAt.toISOString(),
      events: events
        .filter((e) => e.actionId === r.id)
        .map((e) => ({
          kind: e.kind,
          actor: userRef(users, e.actorId),
          note: e.note,
          links: e.links,
          at: e.at.toISOString(),
        })),
    }))
  }

  private record(action: string, code: string, after: unknown, before?: unknown) {
    return this.audit.record({ action, targetType: 'artifact', targetId: code, before, after })
  }
}
