import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { assertCronAuthorized } from '../../../shared/http/cron-auth.js'
import { ComplianceDeadlines } from '../application/deadlines.js'

@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class ComplianceCronController {
  constructor(
    @Inject(ComplianceDeadlines) private readonly deadlines: ComplianceDeadlines,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('compliance-deadlines')
  complianceDeadlines(@Headers('authorization') authorization: string | undefined) {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    return this.deadlines.run()
  }
}
