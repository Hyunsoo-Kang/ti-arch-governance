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
import { UsersModule } from '../users/index.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './application/principle.repository.js'
import { PrincipleCatalog } from './application/principle-catalog.js'
import { PrincipleQueries } from './application/principle-queries.js'
import { PrincipleReview } from './application/principle-review.js'
import { PrincipleViews } from './application/principle-views.js'
import { PrincipleWriter } from './application/principle-writer.js'
import { canEditPrinciple } from './domain/principle-access.js'
import { parseBody, plainTextOf } from './domain/principle-body.js'
import { isInsidePrinciples } from './domain/principle-context.js'
import { checkPrincipleTransition } from './domain/principle-rules.js'
import { PrismaPrincipleRepository } from './infrastructure/prisma-principle.repository.js'
import { CatalogController } from './presentation/catalog.controller.js'
import { PrinciplesController } from './presentation/principles.controller.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule],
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
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
  ) {}

  onModuleInit(): void {
    this.text.register('PRN', (body) => {
      try {
        return plainTextOf(parseBody(body))
      } catch {
        return ''
      }
    })
    this.rules.register('PRN', (ctx) => checkPrincipleTransition(ctx.from, ctx.to, isInsidePrinciples()))
    this.comments.register('PRN', {
      canWrite: (subject, { resource }) =>
        resource.participantIds.includes(subject.userId) ||
        canEditPrinciple(subject, resource.architectArea as ArchitectArea, resource.divisionCodes),
      recipients: async ({ versionId }) => {
        const editors = (await this.principles.editors([versionId])).get(versionId) ?? []
        const request = await this.principles.openRequest(versionId)
        const reviewers = request?.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) ?? []
        return [...editors, ...reviewers]
      },
    })
  }
}
