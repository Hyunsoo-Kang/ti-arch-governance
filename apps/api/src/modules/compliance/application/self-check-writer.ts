import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { AuditRecorder } from '../../audit/index.js'
import { formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { rulesOf, selfIssues, selfSubmitProblems } from '../domain/answers.js'
import { mergeSelf, type SelfInput } from '../domain/item-merge.js'
import { checkReason } from '../domain/reason.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { canJudge, canSelfCheck } from './access.js'
import { AssessmentDraft, bodyHash, checkLock } from './assessment-draft.js'
import { AssessmentLoader, type EditableAssessment } from './assessment-loader.js'
import { firstIssueError } from './item-issues.js'
import { assessmentLink, CMP_ASSIGNED, CMP_SELF_RETURNED, CMP_SELF_SUBMITTED } from './kinds.js'
import type { TechnologyChange } from './technologies.js'

/** 자가 점검(US2, research C5): 저장·제출·보완 요청 */
@Injectable()
export class SelfCheckWriter {
  constructor(
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(AssessmentDraft) private readonly draft: AssessmentDraft,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 자가 점검 저장(FR-010·FR-015·FR-019): items[].self와 사용 기술만 덮어쓴다 */
  async saveSelfCheck(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: { items?: readonly SelfInput[] | undefined; technologies?: TechnologyChange | undefined },
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loader.editable(actor, code, versionNo)
        this.requireOpenSelfCheck(
          actor,
          ctx,
          '자가 점검 담당만 자가 점검을 고칠 수 있음',
          '자가 점검을 제출해 고칠 수 없음',
        )
        checkLock(ctx.version, lock)
        const merged = mergeSelf(ctx.body, change.items ?? [])
        const next = await this.draft.withTechnologies(merged, change.technologies, ctx.system)
        const issues = selfIssues(next.items, rulesOf(ctx.templateVersion.items))
        if (issues.length > 0) throw firstIssueError(issues, '자가 점검을 확인해 주세요')
        await this.draft.save(actor, ctx, next, lock)
        if (!ctx.row.selfCheckerId && !ctx.meta.selfByArchitect)
          await this.store.updateVersion(ctx.version.id, { selfByArchitect: true })
        if (await this.reviews.addEditor(ctx.version.id, actor.userId))
          await this.audit.record({
            action: 'cmp_assessment.self_check_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(next) },
          })
      }),
    )
  }

  /** 자가 점검 제출(FR-011): 필수 미응답이 있으면 막고, 응답을 잠그고 평가 담당에게 할 일 */
  async submitSelfCheck(actor: Subject, code: string, versionNo: number): Promise<void> {
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loader.editable(actor, code, versionNo)
        this.requireOpenSelfCheck(actor, ctx, '자가 점검 담당만 제출할 수 있음', '이미 제출함')
        const problems = selfSubmitProblems(ctx.body.items, rulesOf(ctx.templateVersion.items))
        if (problems.length > 0)
          throw new DomainError('not-ready', problems[0]?.message ?? '제출할 수 없음', { data: { problems } })
        await this.store.updateVersion(ctx.version.id, {
          selfSubmittedAt: new Date(),
          selfSubmittedBy: actor.userId,
        })
        await this.reviews.addEditor(ctx.version.id, actor.userId)
        await this.handOverToAssessor(actor, ctx, code, versionNo)
        await this.audit.record({
          action: 'cmp_assessment.self_check_submitted',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(ctx.body) },
        })
      }),
    )
  }

  /** 보완 요청(FR-011, US2-4): 제출을 풀고 자가 점검 담당에게 할 일 */
  async returnSelfCheck(actor: Subject, code: string, versionNo: number, reason: string): Promise<void> {
    const text = checkReason(reason, '보완 요청 사유를 10자 이상 적어 주세요')
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loader.editable(actor, code, versionNo)
        if (!canJudge(actor, ctx.division))
          throw new DomainError('forbidden', '평가 담당만 보완을 요청할 수 있음')
        const selfCheckerId = ctx.row.selfCheckerId
        if (!ctx.meta.selfSubmittedAt || !selfCheckerId)
          throw new DomainError('conflict', '제출된 자가 점검이 없음')
        await this.store.updateVersion(ctx.version.id, { selfSubmittedAt: null, selfSubmittedBy: null })
        await this.inbox.completeWorkItems({
          kind: CMP_SELF_SUBMITTED,
          sourceArtifactId: ctx.artifact.snapshot.id,
        })
        await this.inbox.assign({
          assigneeId: selfCheckerId,
          kind: CMP_SELF_RETURNED,
          sourceArtifactId: ctx.artifact.snapshot.id,
          reason: text,
          title: `${formatCitation(code, versionNo)} 자가 점검 보완 요청: ${text}`,
          link: assessmentLink(code),
        })
        await this.audit.record({
          action: 'cmp_assessment.self_check_returned',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), reason: text },
        })
      }),
    )
  }

  private requireOpenSelfCheck(
    actor: Subject,
    ctx: EditableAssessment,
    forbidden: string,
    locked: string,
  ): void {
    if (!canSelfCheck(actor, ctx.row, ctx.division)) throw new DomainError('forbidden', forbidden)
    if (ctx.meta.selfSubmittedAt) throw new DomainError('self-check-locked', locked)
  }

  private async handOverToAssessor(
    actor: Subject,
    ctx: EditableAssessment,
    code: string,
    versionNo: number,
  ): Promise<void> {
    for (const kind of [CMP_ASSIGNED, CMP_SELF_RETURNED])
      await this.inbox.completeWorkItems({
        kind,
        sourceArtifactId: ctx.artifact.snapshot.id,
        assigneeId: actor.userId,
      })
    await this.inbox.assign({
      assigneeId: ctx.row.assessorId,
      kind: CMP_SELF_SUBMITTED,
      sourceArtifactId: ctx.artifact.snapshot.id,
      reason: '자가 점검 제출',
      title: `${formatCitation(code, versionNo)} 자가 점검이 제출되었습니다. 판정해 주세요`,
      link: assessmentLink(code),
    })
  }
}
