import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { assertCronAuthorized } from '../../../shared/http/cron-auth.js'
import { SunsetCheck } from '../application/sunset-check.js'

@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class CronController {
  constructor(
    @Inject(SunsetCheck) private readonly sunset: SunsetCheck,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('baseline-sunsets')
  baselineSunsets(@Headers('authorization') authorization: string | undefined): Promise<{ flagged: number }> {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    return this.sunset.run()
  }
}
