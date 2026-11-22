import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'
import { InboxModule } from '../inbox/index.js'
import { UsersModule } from '../users/index.js'
import { REVIEW_REPOSITORY } from './application/review.repository.js'
import { ReviewProfiles } from './application/review-profile.js'
import { ReviewViews } from './application/review-views.js'
import { ReviewWorkflow } from './application/review-workflow.js'
import { PrismaReviewRepository } from './infrastructure/prisma-review.repository.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule],
  providers: [
    ReviewProfiles,
    ReviewWorkflow,
    ReviewViews,
    { provide: REVIEW_REPOSITORY, useClass: PrismaReviewRepository },
  ],
  exports: [ReviewProfiles, ReviewWorkflow, ReviewViews, REVIEW_REPOSITORY],
})
export class ReviewsModule {}
