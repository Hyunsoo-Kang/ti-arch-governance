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
import { Database } from '../../shared/prisma/transaction.js'
import { APP_CONFIG } from '../../shared/config/config.module.js'
import type { AppConfig } from '../../shared/config/config.schema.js'
import { LocalStorage, NoStorage } from '../../shared/storage/local-storage.js'
import { SupabaseStorage } from '../../shared/storage/supabase-storage.js'
import { canEditAreaDocument } from '../../shared/authz/index.js'
import { ADR_REPOSITORY } from './application/adr.repository.js'
import { AdrCandidates } from './application/adr-candidates.js'
import { AdrCatalog } from './application/adr-catalog.js'
import { AdrExceptions } from './application/adr-exceptions.js'
import { AdrLoader } from './application/adr-loader.js'
import { AdrProposals } from './application/adr-proposals.js'
import { AdrReferences } from './application/adr-references.js'
import { AdrRelations } from './application/adr-relations.js'
import { AdrSelections } from './application/adr-selections.js'
import { AdrDrafts } from './application/adr-drafts.js'
import { AdrExports } from './application/adr-exports.js'
import { AdrImportCleanup } from './application/adr-import-cleanup.js'
import { AdrImportPreview } from './application/adr-import-preview.js'
import { AdrImportCommit } from './application/adr-import-commit.js'
import { ADR_IMPORT_STORAGE, AdrImportUploads } from './application/adr-import-uploads.js'
import { AdrQueries } from './application/adr-queries.js'
import { AdrReview } from './application/adr-review.js'
import { AdrFacts } from './application/adr-facts.js'
import { AdrViews } from './application/adr-views.js'
import { AdrWriter } from './application/adr-writer.js'
import { ADR_SCHEMA, parseBody, plainTextOf } from './domain/adr-body.js'
import { PrismaAdrRepository } from './infrastructure/prisma-adr.repository.js'
import { AdrsController } from './presentation/adrs.controller.js'
import { AdrImportController } from './presentation/adr-import.controller.js'
import { AdrImportCronController } from './presentation/adr-import-cron.controller.js'

@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule, ReviewsModule, TaxonomyModule, BaselinesModule],
  controllers: [AdrsController, AdrImportController, AdrImportCronController],
  providers: [
    AdrLoader,
    AdrReferences,
    AdrSelections,
    AdrProposals,
    AdrCatalog,
    AdrCandidates,
    AdrRelations,
    AdrDrafts,
    AdrWriter,
    AdrViews,
    AdrFacts,
    AdrReview,
    AdrQueries,
    AdrExports,
    AdrExceptions,
    AdrImportPreview,
    AdrImportCommit,
    AdrImportCleanup,
    AdrImportUploads,
    {
      provide: ADR_IMPORT_STORAGE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        config.OBJECT_STORAGE === 'local'
          ? new LocalStorage(config)
          : config.OBJECT_STORAGE === 'supabase' && config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
            ? new SupabaseStorage(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, 'adr-imports')
            : new NoStorage(),
    },
    { provide: ADR_REPOSITORY, useClass: PrismaAdrRepository },
  ],
  exports: [AdrExceptions, AdrDrafts, AdrViews, AdrFacts, AdrImportCleanup],
})
export class DecisionsModule implements OnModuleInit {
  constructor(
    @Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(COMMENT_POLICIES) private readonly comments: CommentPolicies,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  onModuleInit(): void {
    this.text.register('ADR', (body) => {
      try {
        return plainTextOf(parseBody(body))
      } catch {
        return ''
      }
    })
    // ADR 모듈이 만든 ADR(adr@1)만 영역 화면(검토 공통 흐름)을 거치게 한다
    this.rules.register('ADR', (ctx) => {
      if (ctx.bodySchema === ADR_SCHEMA) checkReviewedTransition(isInsideArea('ADR'), 'ADR')
    })
    // 댓글: 지정 검토자, 그 ADR의 주 영역·범위 아키텍트, 작성자(제안자 포함)
    this.comments.register('ADR', {
      canWrite: async (subject, { versionId, resource }) => {
        if (resource.participantIds.includes(subject.userId) || resource.authorId === subject.userId)
          return true
        const row = await this.db.client.artifactVersion.findUnique({
          where: { id: versionId },
          select: { artifact: { select: { adr: { select: { architectArea: true } } } } },
        })
        const area = row?.artifact.adr?.architectArea
        return Boolean(area && canEditAreaDocument(subject, area, resource.divisionCodes))
      },
      recipients: async ({ versionId }) => {
        const editors = (await this.reviews.editors([versionId])).get(versionId) ?? []
        const request = await this.reviews.openRequest(versionId)
        const reviewers = request?.reviewers.filter((r) => !r.removedAt).map((r) => r.userId) ?? []
        return [...editors, ...reviewers]
      },
    })
  }
}
