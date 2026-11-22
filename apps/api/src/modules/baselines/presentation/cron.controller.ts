import { timingSafeEqual } from 'node:crypto'
import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { SunsetCheck } from '../application/sunset-check.js'

function matches(header: string | undefined, secret: string | undefined): boolean {
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/** Vercel Cron 전용(B10). 세션 대신 CRON_SECRET으로 인증한다. */
@ApiExcludeController()
@Public()
@Controller('internal/cron')
export class CronController {
  constructor(
    @Inject(SunsetCheck) private readonly sunset: SunsetCheck,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Vercel Cron은 GET으로 부른다 */
  @Get('baseline-sunsets')
  baselineSunsets(@Headers('authorization') authorization: string | undefined): Promise<{ flagged: number }> {
    if (!matches(authorization, this.config.CRON_SECRET))
      throw new DomainError('unauthenticated', 'cron 인증 실패')
    return this.sunset.run()
  }
}
