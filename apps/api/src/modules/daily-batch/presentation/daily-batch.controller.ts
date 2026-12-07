import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { assertCronAuthorized } from '../../../shared/http/cron-auth.js'
import { DailyBatch, type DailyBatchResult } from '../application/daily-batch.js'

/** Vercel Cron이 매일 한 번 부른다. 개별 일의 경로(internal/cron/*)는 손으로 다시 돌릴 때 쓴다 */
@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class DailyBatchController {
  constructor(
    @Inject(DailyBatch) private readonly batch: DailyBatch,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('daily')
  daily(@Headers('authorization') authorization: string | undefined): Promise<DailyBatchResult> {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    return this.batch.run()
  }
}
