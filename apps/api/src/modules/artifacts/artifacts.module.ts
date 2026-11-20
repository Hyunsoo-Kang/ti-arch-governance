import { Module } from '@nestjs/common'
import { InboxModule } from '../inbox/index.js'
import { ARTIFACT_REPOSITORY, ID_COUNTER } from './application/artifact.repository.js'
import { ArtifactKernel } from './application/artifact-kernel.service.js'
import { ArtifactReader } from './application/artifact-reader.js'
import { GetArtifactQuery } from './application/get-artifact.query.js'
import { GetLinksQuery } from './application/get-links.query.js'
import { GetVersionQuery } from './application/get-version.query.js'
import { ListArtifactsQuery } from './application/list-artifacts.query.js'
import { OnVersionApproved } from './application/on-version-approved.js'
import { TRANSITION_RULES, TransitionRules } from './domain/transition-rule.js'
import { PrismaArtifactRepository } from './infrastructure/prisma-artifact.repository.js'
import { PrismaIdCounter } from './infrastructure/prisma-id-counter.js'
import { ArtifactsController } from './presentation/artifacts.controller.js'

@Module({
  imports: [InboxModule],
  controllers: [ArtifactsController],
  providers: [
    ArtifactKernel,
    ArtifactReader,
    GetArtifactQuery,
    GetVersionQuery,
    GetLinksQuery,
    ListArtifactsQuery,
    OnVersionApproved,
    { provide: TRANSITION_RULES, useValue: new TransitionRules() },
    { provide: ARTIFACT_REPOSITORY, useClass: PrismaArtifactRepository },
    { provide: ID_COUNTER, useClass: PrismaIdCounter },
  ],
  exports: [ArtifactKernel, TRANSITION_RULES, GetVersionQuery, ListArtifactsQuery],
})
export class ArtifactsModule {}
