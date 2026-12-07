import { Module } from '@nestjs/common'
import { AdvisorModule } from '../advisor/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { ComplianceModule } from '../compliance/index.js'
import { DecisionsModule } from '../decisions/index.js'
import { GateReviewsModule } from '../gate-reviews/index.js'
import { TechIntelModule } from '../tech-intel/index.js'
import { DailyBatch } from './application/daily-batch.js'
import { DailyBatchController } from './presentation/daily-batch.controller.js'

/** 매일 배치 묶음: ADR 가져오기 정리 · 기준선 퇴출 기한 · 리뷰 지적 기한 · 컴플라이언스 기한 · 기술 동향(기준선 위반 포함) · AI 예시 문장 */
@Module({
  imports: [
    AdvisorModule,
    BaselinesModule,
    ComplianceModule,
    DecisionsModule,
    GateReviewsModule,
    TechIntelModule,
  ],
  controllers: [DailyBatchController],
  providers: [DailyBatch],
})
export class DailyBatchModule {}
