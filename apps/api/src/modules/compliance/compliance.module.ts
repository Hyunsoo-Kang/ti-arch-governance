import { Inject, Module, type OnModuleInit } from '@nestjs/common'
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
import { DecisionsModule } from '../decisions/index.js'
import { GateReviewsModule } from '../gate-reviews/index.js'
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
import { ActionsService } from './application/actions.service.js'
import { AssessmentDigests } from './application/assessment-digests.js'
import { AssessmentQueries } from './application/assessment-queries.js'
import { AssessmentReadiness } from './application/assessment-readiness.js'
import { AssessmentViews } from './application/assessment-views.js'
import { AssessmentAssignees } from './application/assessment-assignees.js'
import { AssessmentCarryOver } from './application/assessment-carry-over.js'
import { AssessmentDraft } from './application/assessment-draft.js'
import { AssessmentGrounds } from './application/assessment-grounds.js'
import { AssessmentItemViews } from './application/assessment-item-views.js'
import { AssessmentLoader } from './application/assessment-loader.js'
import { AssessmentWriter } from './application/assessment-writer.js'
import { JudgmentWriter } from './application/judgment-writer.js'
import { SelfCheckWriter } from './application/self-check-writer.js'
import { CampaignOptions } from './application/campaign-options.js'
import { CampaignsService } from './application/campaigns.service.js'
import { ComplianceDashboard } from './application/dashboard.js'
import { EvidenceCitations } from './application/citations.js'
import { ComplianceReview } from './application/compliance-profile.js'
import { ComplianceDeadlines } from './application/deadlines.js'
import { EvidenceCandidates } from './application/evidence.js'
import { Grounds } from './application/grounds.js'
import { Technologies } from './application/technologies.js'
import { TemplateGroundsListener } from './application/template-grounds.listener.js'
import { TemplatesService } from './application/templates.service.js'
import { CMP_SCHEMA, parseBody, plainTextOf } from './domain/cmp-body.js'
import { ActionRepository } from './infrastructure/prisma-action.repository.js'
import { AssessmentRepository } from './infrastructure/prisma-assessment.repository.js'
import { CampaignRepository } from './infrastructure/prisma-campaign.repository.js'
import { TemplateRepository } from './infrastructure/prisma-template.repository.js'
import { ComplianceActionsController } from './presentation/actions.controller.js'
import { ComplianceAssessmentsController } from './presentation/assessments.controller.js'
import { ComplianceCampaignsController } from './presentation/campaigns.controller.js'
import { ComplianceCronController } from './presentation/cron.controller.js'
import { ComplianceDashboardController } from './presentation/dashboard.controller.js'
import { ComplianceTemplatesController } from './presentation/templates.controller.js'

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(stringsIn)
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn)
  return []
}

/** 아키텍처 컴플라이언스 평가(006): 평가표·회차·평가·자가 점검·판정·기준선 대조·증빙·단계 결재·시정 조치·현황 */
@Module({
  imports: [
    ArtifactsModule,
    UsersModule,
    InboxModule,
    ReviewsModule,
    TaxonomyModule,
    BaselinesModule,
    DecisionsModule,
    GateReviewsModule,
  ],
  controllers: [
    ComplianceTemplatesController,
    ComplianceCampaignsController,
    ComplianceAssessmentsController,
    ComplianceActionsController,
    ComplianceDashboardController,
    ComplianceCronController,
  ],
  providers: [
    Grounds,
    Technologies,
    EvidenceCitations,
    TemplatesService,
    CampaignsService,
    CampaignOptions,
    AssessmentLoader,
    AssessmentAssignees,
    AssessmentCarryOver,
    AssessmentGrounds,
    AssessmentDraft,
    AssessmentWriter,
    SelfCheckWriter,
    JudgmentWriter,
    AssessmentItemViews,
    AssessmentViews,
    AssessmentReadiness,
    ComplianceReview,
    EvidenceCandidates,
    ActionsService,
    AssessmentQueries,
    ComplianceDashboard,
    ComplianceDeadlines,
    TemplateGroundsListener,
    TemplateRepository,
    AssessmentRepository,
    CampaignRepository,
    ActionRepository,
    AssessmentDigests,
  ],
  exports: [AssessmentDigests, AssessmentViews, ComplianceDeadlines],
})
export class ComplianceModule implements OnModuleInit {
  constructor(
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(COMMENT_POLICIES) private readonly comments: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
  ) {}

  onModuleInit(): void {
    // cmp@1이 아닌 본문(모듈 이전 커널 산출물)은 기본 추출처럼 문자열을 모은다
    this.text.register('CMP', (body) => {
      try {
        return plainTextOf(parseBody(body))
      } catch {
        return stringsIn(body).join(' ')
      }
    })
    // 컴플라이언스 모듈이 만든 평가(cmp@1)만 결재 흐름(검토 공통)을 거치게 한다
    this.rules.register('CMP', (ctx) => {
      if (ctx.bodySchema === CMP_SCHEMA) checkReviewedTransition(isInsideArea('CMP'), 'CMP')
    })
    // 댓글: 지정 결재자, 평가 담당·자가 점검 담당, 시스템 부문 아키텍트(영업은 읽기부터 막힘)
    this.comments.register('CMP', {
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
