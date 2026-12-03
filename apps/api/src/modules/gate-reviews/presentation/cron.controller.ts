import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { assertCronAuthorized } from '../../../shared/http/cron-auth.js'
import { FindingDeadlines } from '../application/finding-deadlines.js'

@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class ReviewCronController {
  constructor(
    @Inject(FindingDeadlines) private readonly deadlines: FindingDeadlines,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('finding-deadlines')
  findingDeadlines(
    @Headers('authorization') authorization: string | undefined,
  ): Promise<{ reminded: number }> {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    return this.deadlines.run()
  }
}
