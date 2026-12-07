import { Inject, Module, type OnModuleInit } from '@nestjs/common'
import { canEditAreaDocument } from '../../shared/authz/index.js'
import {
  ArtifactsModule,
  COMMENT_POLICIES,
  type CommentPolicies,
  PLAIN_TEXT,
  type PlainTextExtractors,
  TRANSITION_RULES,
  type TransitionRules,
} from '../artifacts/index.js'
import { InboxModule } from '../inbox/index.js'
import {
  checkReviewedTransition,
  isInsideArea,
  REVIEW_REPOSITORY,
  type ReviewRepository,
  ReviewsModule,
} from '../reviews/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { TechIntelModule } from '../tech-intel/index.js'
import { UsersModule } from '../users/index.js'
import { BASELINE_REPOSITORY } from './application/baseline.repository.js'
import { BaselineConformance } from './application/baseline-conformance.js'
import { BaselineQueries } from './application/baseline-queries.js'
import { BaselineReview } from './application/baseline-review.js'
import { BaselineViews } from './application/baseline-views.js'
import { BaselineCandidates } from './application/baseline-candidates.js'
import { BaselineItemChecks } from './application/baseline-item-checks.js'
import { BaselineReferences } from './application/baseline-references.js'
import { BaselineWriter } from './application/baseline-writer.js'
import { CategoryCatalog } from './application/category-catalog.js'
import { RadarQuery } from './application/radar-query.js'
import { SunsetCheck } from './application/sunset-check.js'
import { BASELINE_SCHEMA, parseBody } from './domain/baseline-body.js'
import { PrismaBaselineRepository } from './infrastructure/prisma-baseline.repository.js'
import { BaselinesController } from './presentation/baselines.controller.js'
import { CronController } from './presentation/cron.controller.js'
import { RadarController } from './presentation/radar.controller.js'
import { stripMarkdown } from '../../shared/text/markdown.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule, ReviewsModule, TaxonomyModule, TechIntelModule],
  controllers: [RadarController, CronController, BaselinesController],
  providers: [
    BaselineCandidates,
    BaselineItemChecks,
    BaselineReferences,
    BaselineWriter,
    BaselineReview,
    BaselineViews,
    CategoryCatalog,
    BaselineConformance,
    BaselineQueries,
    RadarQuery,
    SunsetCheck,
    { provide: BASELINE_REPOSITORY, useClass: PrismaBaselineRepository },
  ],
  exports: [BaselineConformance, SunsetCheck],
})
export class BaselinesModule implements OnModuleInit {
  constructor(
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(COMMENT_POLICIES) private readonly comments: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
  ) {}

  onModuleInit(): void {
    // 항목 기술 이름 검색은 baseline_item 조인으로 한다(병합·이름 변경을 따라가려고). 평문은 개요만 넣는다.
    this.text.register('BSL', (body) => {
      try {
        return stripMarkdown(parseBody(body).overview)
      } catch {
        return ''
      }
    })
    // 기준선 모듈이 만든 실제 기준선(baseline@1)만 영역 화면을 거치게 한다(T013).
    this.rules.register('BSL', (ctx) => {
      if (ctx.bodySchema === BASELINE_SCHEMA) checkReviewedTransition(isInsideArea('BSL'), '기준선')
    })
    this.comments.register('BSL', {
      canWrite: (subject, { resource }) =>
        resource.participantIds.includes(subject.userId) ||
        (resource.architectArea !== null &&
          canEditAreaDocument(subject, resource.architectArea, resource.divisionCodes)),
      recipients: async ({ versionId }) => {
        const editors = (await this.reviews.editors([versionId])).get(versionId) ?? []
        const request = await this.reviews.openRequest(versionId)
        const reviewers = request?.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) ?? []
        return [...editors, ...reviewers]
      },
    })
  }
}
