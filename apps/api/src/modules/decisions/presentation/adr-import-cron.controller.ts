import { timingSafeEqual } from 'node:crypto'
import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AdrImportCleanup } from '../application/adr-import-cleanup.js'

@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class AdrImportCronController {
  constructor(
    @Inject(AdrImportCleanup) private readonly cleanup: AdrImportCleanup,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('adr-import-cleanup')
  run(@Headers('authorization') authorization?: string): ReturnType<AdrImportCleanup['run']> {
    const secret = this.config.CRON_SECRET
    if (!secret || !authorization) throw new DomainError('unauthenticated', 'cron 인증 실패')
    const expected = Buffer.from(`Bearer ${secret}`)
    const actual = Buffer.from(authorization)
    if (actual.length !== expected.length || !timingSafeEqual(expected, actual))
      throw new DomainError('unauthenticated', 'cron 인증 실패')
    return this.cleanup.run()
  }
}
