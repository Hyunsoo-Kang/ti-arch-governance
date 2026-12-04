import { webLinks } from '@tig/rules'
import { Database } from '../../../shared/prisma/transaction.js'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { canEditAreaDocument, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactKernel, ArtifactReader } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { ReviewProfiles, ReviewWorkflow } from '../../reviews/index.js'
import { parseBody, scopeDivisions } from '../domain/baseline-body.js'
import { BASELINE_REPOSITORY, type BaselineRepository } from './baseline.repository.js'
import { BaselineViews } from './baseline-views.js'
import { BaselineWriter } from './baseline-writer.js'
import { BASELINE_WORK } from './baseline-work-kinds.js'

type DecideInput = Parameters<ReviewWorkflow['decide']>[4]
type DeprecationInput = Parameters<ReviewWorkflow['requestDeprecation']>[3]

/** 기준선 검토(US2). 규칙은 공통 검토 워크플로(ADR-0020)에 있고 여기서는 기준선 프로필을 등록하고 위임한다. */
@Injectable()
export class BaselineReview implements OnModuleInit {
  constructor(
    @Inject(ReviewWorkflow) private readonly workflow: ReviewWorkflow,
    @Inject(ReviewProfiles) private readonly profiles: ReviewProfiles,
    @Inject(BaselineWriter) private readonly writer: BaselineWriter,
    @Inject(BaselineViews) private readonly views: BaselineViews,
    @Inject(BASELINE_REPOSITORY) private readonly baselines: BaselineRepository,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.profiles.register({
      type: 'BSL',
      noun: '기준선',
      auditPrefix: 'baseline',
      kinds: {
        review: BASELINE_WORK.review,
        deprecationReview: BASELINE_WORK.deprecationReview,
        rejected: BASELINE_WORK.rejected,
        reviewerNeeded: BASELINE_WORK.reviewerNeeded,
        approved: BASELINE_WORK.approved,
      },
      link: (code) => webLinks.artifact('BSL', code),
      scopeOf: (body) => scopeDivisions(parseBody(body).scope),
      canEdit: canEditAreaDocument,
      checkReady: async (version) => {
        const blocking = (await this.views.problemsOf(version)).filter((p) => p.blocking)
        const first = blocking[0]
        if (first)
          throw new DomainError(
            first.type as Exclude<typeof first.type, 'missing-replacement' | 'relation-conflict'>,
            first.message,
            {
              data: { itemNos: first.itemNos, problems: blocking },
            },
          )
      },
      afterApproved: async (actor, code) => {
        await this.writer.syncDivisions(actor, code)
        await this.inbox.completeWorkItems({
          kind: BASELINE_WORK.sunsetPassed,
          sourceArtifactId: await this.idOf(code),
        })
      },
      afterDeprecated: async (artifactId, replacementArtifactId) => {
        await this.baselines.setReplacement(artifactId, replacementArtifactId)
      },
    })
  }

  candidates(actor: Subject, code: string, versionNo: number) {
    return this.workflow.candidates('BSL', actor, code, versionNo)
  }

  request(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    reviewerIds: readonly string[],
  ) {
    return this.workflow.request('BSL', actor, code, versionNo, ifMatch, reviewerIds)
  }

  requestDeprecation(actor: Subject, code: string, input: DeprecationInput) {
    return this.workflow.requestDeprecation('BSL', actor, code, input)
  }

  withdraw(actor: Subject, code: string, versionNo: number) {
    return this.workflow.withdraw('BSL', actor, code, versionNo)
  }

  addReviewers(actor: Subject, code: string, versionNo: number, userIds: readonly string[]) {
    return this.workflow.addReviewers('BSL', actor, code, versionNo, userIds)
  }

  removeReviewer(actor: Subject, code: string, versionNo: number, userId: string) {
    return this.workflow.removeReviewer('BSL', actor, code, versionNo, userId)
  }

  decide(actor: Subject, code: string, versionNo: number, input: DecideInput) {
    return this.workflow.decide('BSL', actor, code, versionNo, input)
  }

  /** 재검토 완료(FR-016): 같은 영역 아키텍트가 의견을 남기고 표시·할 일을 해제한다. */
  async clearNeedsReview(actor: Subject, code: string, versionNo: number, reason: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    const area = artifact.snapshot.architectArea
    if (artifact.snapshot.type !== 'BSL' || !area) throw new DomainError('not-found', '기준선 없음')
    if (!canEditAreaDocument(actor, area, artifact.snapshot.divisionCodes))
      throw new DomainError('forbidden', '기준선 편집 권한 없음')
    await this.db.transaction(async () => {
      await this.kernel.clearNeedsReview(actor, code, versionNo, reason, 'reason')
      await this.inbox.completeWorkItems({
        kind: BASELINE_WORK.sunsetPassed,
        sourceArtifactId: artifact.snapshot.id,
      })
    })
  }

  private async idOf(code: string): Promise<string> {
    return (await this.reader.unchecked(code)).artifact.snapshot.id
  }
}
