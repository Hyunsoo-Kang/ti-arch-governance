import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { InboxModule } from '../inbox/index.js'
import { ReviewsModule } from '../reviews/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { UsersModule } from '../users/index.js'
import { Citations } from './application/citations.js'
import { GATE_REPOSITORY } from './application/gate.repository.js'
import { GatesService } from './application/gates.service.js'
import { PrismaGateRepository } from './infrastructure/prisma-gate.repository.js'

/** 아키텍처 리뷰(005): 게이트·회차·리뷰·체크리스트·순차 결재·지적사항 */
@Module({
  imports: [ArtifactsModule, UsersModule, InboxModule, ReviewsModule, TaxonomyModule, BaselinesModule],
  providers: [Citations, GatesService, { provide: GATE_REPOSITORY, useClass: PrismaGateRepository }],
})
export class GateReviewsModule {}
