import { Inject, Module, type OnModuleInit } from '@nestjs/common'
import type { ArchitectArea } from '../../shared/authz/index.js'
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
import { isInsideArea, REVIEW_REPOSITORY, type ReviewRepository, ReviewsModule } from '../reviews/index.js'
import { UsersModule } from '../users/index.js'
import { PRINCIPLE_REPOSITORY } from './application/principle.repository.js'
import { PrincipleCatalog } from './application/principle-catalog.js'
import { PrincipleQueries } from './application/principle-queries.js'
import { PrincipleReview } from './application/principle-review.js'
import { PrincipleViews } from './application/principle-views.js'
import { PrincipleWriter } from './application/principle-writer.js'
import { canEditPrinciple } from './domain/principle-access.js'
import { parseAnyBody, plainTextOfAny } from './domain/principle-body.js'
import { checkPrincipleTransition } from './domain/principle-rules.js'
import { PrismaPrincipleRepository } from './infrastructure/prisma-principle.repository.js'
import { CatalogController } from './presentation/catalog.controller.js'
import { PrinciplesController } from './presentation/principles.controller.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule, ReviewsModule],
  controllers: [CatalogController, PrinciplesController],
  providers: [
    PrincipleWriter,
    PrincipleReview,
    PrincipleViews,
    PrincipleQueries,
    PrincipleCatalog,
    { provide: PRINCIPLE_REPOSITORY, useClass: PrismaPrincipleRepository },
  ],
})
export class PrinciplesModule implements OnModuleInit {
  constructor(
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(COMMENT_POLICIES) private readonly comments: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
  ) {}

  onModuleInit(): void {
    // 검색 글은 판에 맞게 모든 구역에서 뽑는다(010 FR-008, 하지 않는다·예외까지)
    this.text.register('PRN', (body, bodySchema) => {
      try {
        return plainTextOfAny(parseAnyBody(bodySchema ?? '', body))
      } catch {
        return ''
      }
    })
    this.rules.register('PRN', (ctx) => checkPrincipleTransition(ctx.from, ctx.to, isInsideArea('PRN')))
    this.comments.register('PRN', {
      canWrite: (subject, { resource }) =>
        resource.participantIds.includes(subject.userId) ||
        canEditPrinciple(subject, resource.architectArea as ArchitectArea, resource.divisionCodes),
      recipients: async ({ versionId }) => {
        const editors = (await this.reviews.editors([versionId])).get(versionId) ?? []
        const request = await this.reviews.openRequest(versionId)
        const reviewers = request?.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) ?? []
        return [...editors, ...reviewers]
      },
    })
  }
}
