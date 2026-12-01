import { Inject, Module, type OnModuleInit } from '@nestjs/common'
import { ReviewDigests } from './application/review-digests.js'
import {
  ArtifactsModule,
  COMMENT_POLICIES,
  type CommentPolicies,
  PLAIN_TEXT,
  type PlainTextExtractors,
  TRANSITION_RULES,
  type TransitionRules,
} from '../artifacts/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { InboxModule } from '../inbox/index.js'
import {
  checkReviewedTransition,
  isInsideArea,
  REVIEW_REPOSITORY,
  type ReviewRepository,
  ReviewsModule,
} from '../reviews/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { UsersModule } from '../users/index.js'
import { isDivisionArchitect } from './application/access.js'
import { Citations } from './application/citations.js'
import { CyclesService } from './application/cycles.service.js'
import { FINDING_STORE } from './application/finding.store.js'
import { FindingDeadlines } from './application/finding-deadlines.js'
import { FindingsService } from './application/findings.service.js'
import { GATE_REPOSITORY } from './application/gate.repository.js'
import { GatesService } from './application/gates.service.js'
import { REVIEW_STORE } from './application/review.store.js'
import { ReviewEvidence } from './application/review-evidence.js'
import { RevReview } from './application/review-profile.js'
import { ReviewQueries } from './application/review-queries.js'
import { ReviewReadiness } from './application/review-readiness.js'
import { ReviewViews } from './application/review-views.js'
import { ReviewWriter } from './application/review-writer.js'
import { TemplateGroundsListener } from './application/template-grounds.listener.js'
import { parseBody, plainTextOf, REV_SCHEMA } from './domain/rev-body.js'
import { PrismaFindingStore } from './infrastructure/prisma-finding.store.js'
import { PrismaGateRepository } from './infrastructure/prisma-gate.repository.js'
import { PrismaReviewStore } from './infrastructure/prisma-review.store.js'
import { ReviewCronController } from './presentation/cron.controller.js'
import { GatesController } from './presentation/gates.controller.js'
import { ReviewsController } from './presentation/reviews.controller.js'

/** 아키텍처 리뷰(005): 게이트·회차·리뷰·체크리스트·순차 결재·지적사항 */
@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule, ReviewsModule, TaxonomyModule, BaselinesModule],
  controllers: [ReviewsController, GatesController, ReviewCronController],
  providers: [
    ReviewDigests,
    Citations,
    GatesService,
    CyclesService,
    ReviewWriter,
    ReviewReadiness,
    RevReview,
    ReviewViews,
    ReviewQueries,
    FindingsService,
    FindingDeadlines,
    TemplateGroundsListener,
    ReviewEvidence,
    { provide: GATE_REPOSITORY, useClass: PrismaGateRepository },
    { provide: REVIEW_STORE, useClass: PrismaReviewStore },
    { provide: FINDING_STORE, useClass: PrismaFindingStore },
  ],
  exports: [ReviewEvidence, ReviewDigests],
})
export class GateReviewsModule implements OnModuleInit {
  constructor(
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(COMMENT_POLICIES) private readonly comments: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
  ) {}

  onModuleInit(): void {
    this.text.register('REV', (body) => {
      try {
        return plainTextOf(parseBody(body))
      } catch {
        return ''
      }
    })
    // 리뷰 모듈이 만든 리뷰(rev@1)만 결재 흐름(검토 공통)을 거치게 한다
    this.rules.register('REV', (ctx) => {
      if (ctx.bodySchema === REV_SCHEMA) checkReviewedTransition(ctx.from, ctx.to, isInsideArea('REV'), 'REV')
    })
    // 댓글: 지정 결재자, 작성자·담당자, 시스템 부문 아키텍트(영업은 읽기부터 막힘)
    this.comments.register('REV', {
      canWrite: (subject, { resource }) =>
        Promise.resolve(
          resource.participantIds.includes(subject.userId) ||
            resource.authorId === subject.userId ||
            resource.ownerId === subject.userId ||
            resource.divisionCodes.some((d) => isDivisionArchitect(subject, d)),
        ),
      recipients: async ({ versionId }) => {
        const editors = (await this.reviews.editors([versionId])).get(versionId) ?? []
        const request = await this.reviews.openRequest(versionId)
        const reviewers = request?.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) ?? []
        return [...editors, ...reviewers]
      },
    })
  }
}
