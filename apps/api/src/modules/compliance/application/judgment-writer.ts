import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { AuditRecorder } from '../../audit/index.js'
import { formatCitation } from '../../artifacts/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { judgmentIssues, normalizeExceptions } from '../domain/answers.js'
import { type JudgmentInput, mergeJudgment } from '../domain/item-merge.js'
import { canJudge } from './access.js'
import { AssessmentDraft, bodyHash, checkLock } from './assessment-draft.js'
import { AssessmentLoader } from './assessment-loader.js'
import { firstIssueError } from './item-issues.js'
import type { TechnologyChange } from './technologies.js'

/** 판정 저장(US4, research C5) */
@Injectable()
export class JudgmentWriter {
  constructor(
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(AssessmentDraft) private readonly draft: AssessmentDraft,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** FR-013·FR-014·FR-021·FR-023: items[].judgment·exception과 사용 기술만 덮어쓴다 */
  async saveJudgment(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: { items?: readonly JudgmentInput[] | undefined; technologies?: TechnologyChange | undefined },
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loader.editable(actor, code, versionNo)
        if (!canJudge(actor, ctx.division))
          throw new DomainError('forbidden', '시스템 부문 아키텍트만 판정할 수 있음')
        if (ctx.row.selfCheckerId && !ctx.meta.selfSubmittedAt)
          throw new DomainError('self-check-pending', '자가 점검 제출 전')
        checkLock(ctx.version, lock)
        const merged = mergeJudgment(ctx.body, change.items ?? [])
        const withTechnologies = await this.draft.withTechnologies(merged, change.technologies, ctx.system)
        const next = { ...withTechnologies, items: normalizeExceptions(withTechnologies.items) }
        const issues = judgmentIssues(next.items, kstToday())
        if (issues.length > 0) throw firstIssueError(issues, '판정을 확인해 주세요')
        await this.draft.save(actor, ctx, next, lock)
        if (await this.reviews.addEditor(ctx.version.id, actor.userId))
          await this.audit.record({
            action: 'cmp_assessment.judgment_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(next) },
          })
      }),
    )
  }
}
