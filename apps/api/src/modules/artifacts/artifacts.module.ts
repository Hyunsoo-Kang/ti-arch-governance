import { Module } from '@nestjs/common'
import { InboxModule } from '../inbox/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { ARTIFACT_REPOSITORY, ID_COUNTER } from './application/artifact.repository.js'
import { ArtifactKernel } from './application/artifact-kernel.service.js'
import { ArtifactReader } from './application/artifact-reader.js'
import { CommentsService } from './application/comments.service.js'
import { GetArtifactQuery } from './application/get-artifact.query.js'
import { GetLinksQuery } from './application/get-links.query.js'
import { GetVersionQuery } from './application/get-version.query.js'
import { ListArtifactsQuery } from './application/list-artifacts.query.js'
import { SearchApprovedQuery } from './application/search-approved.query.js'
import { ArtifactSummaries } from './application/artifact-summary.js'
import { OnVersionApproved } from './application/on-version-approved.js'
import { ArtifactSources } from './application/artifact-sources.js'
import { ArtifactProjects } from './application/artifact-projects.js'
import { UpdateMetadataHandler } from './application/update-metadata.handler.js'
import { COMMENT_POLICIES, CommentPolicies } from './domain/comment-policy.js'
import { PLAIN_TEXT, PlainTextExtractors } from './domain/plain-text.js'
import { TRANSITION_RULES, TransitionRules } from './domain/transition-rule.js'
import { PrismaArtifactRepository } from './infrastructure/prisma-artifact.repository.js'
import { PrismaIdCounter } from './infrastructure/prisma-id-counter.js'
import { ArtifactsController } from './presentation/artifacts.controller.js'
import { CommentsController } from './presentation/comments.controller.js'

@Module({
  imports: [InboxModule, TaxonomyModule],
  controllers: [ArtifactsController, CommentsController],
  providers: [
    ArtifactKernel,
    ArtifactReader,
    CommentsService,
    GetArtifactQuery,
    GetVersionQuery,
    GetLinksQuery,
    ListArtifactsQuery,
    SearchApprovedQuery,
    ArtifactSummaries,
    OnVersionApproved,
    ArtifactSources,
    UpdateMetadataHandler,
    ArtifactProjects,
    { provide: TRANSITION_RULES, useValue: new TransitionRules() },
    { provide: PLAIN_TEXT, useValue: new PlainTextExtractors() },
    { provide: COMMENT_POLICIES, useValue: new CommentPolicies() },
    { provide: ARTIFACT_REPOSITORY, useClass: PrismaArtifactRepository },
    { provide: ID_COUNTER, useClass: PrismaIdCounter },
  ],
  exports: [
    ArtifactKernel,
    ArtifactReader,
    CommentsService,
    TRANSITION_RULES,
    PLAIN_TEXT,
    COMMENT_POLICIES,
    GetVersionQuery,
    GetLinksQuery,
    GetArtifactQuery,
    ListArtifactsQuery,
    SearchApprovedQuery,
    ArtifactSummaries,
    UpdateMetadataHandler,
    ArtifactProjects,
    ArtifactSources,
  ],
})
export class ArtifactsModule {}
