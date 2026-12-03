import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'
import { InboxModule } from '../inbox/index.js'
import { UsersModule } from '../users/index.js'
import { REVIEW_REPOSITORY } from './application/review.repository.js'
import { ReviewProfiles } from './application/review-profile.js'
import { ReviewViews } from './application/review-views.js'
import { ReviewWorkflow } from './application/review-workflow.js'
import { ReviewDecisions } from './application/review-decisions.js'
import { ReviewRequests } from './application/review-requests.js'
import { ReviewSupport } from './application/review-support.js'
import { ReviewerCandidates } from './application/reviewer-candidates.js'
import { ReviewerChanges } from './application/reviewer-changes.js'
import { ReviewerLoss } from './application/reviewer-loss.js'
import { PrismaReviewRepository } from './infrastructure/prisma-review.repository.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule],
  providers: [
    ReviewProfiles,
    ReviewSupport,
    ReviewerCandidates,
    ReviewRequests,
    ReviewDecisions,
    ReviewerChanges,
    ReviewerLoss,
    ReviewWorkflow,
    ReviewViews,
    { provide: REVIEW_REPOSITORY, useClass: PrismaReviewRepository },
  ],
  exports: [ReviewProfiles, ReviewWorkflow, ReviewViews, REVIEW_REPOSITORY],
})
export class ReviewsModule {}
