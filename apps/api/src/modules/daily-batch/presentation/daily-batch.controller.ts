import { Controller, Get, Headers, Inject, Res } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import type { Response } from 'express'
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

  /** 한 일이라도 실패하면 500 — Vercel 크론 모니터링은 상태 코드만 보므로. 본문에는 일마다 결과를 그대로 싣는다 */
  @Get('daily')
  async daily(
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DailyBatchResult> {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    const result = await this.batch.run()
    if (!result.ok) res.status(500)
    return result
  }
}
