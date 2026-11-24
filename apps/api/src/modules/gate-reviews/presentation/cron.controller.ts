import { timingSafeEqual } from 'node:crypto'
import { Controller, Get, Headers, Inject } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Public } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { FindingDeadlines } from '../application/finding-deadlines.js'

function matches(header: string | undefined, secret: string | undefined): boolean {
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/** Vercel Cron 전용(research R11). 세션 대신 CRON_SECRET으로 인증한다 */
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
    if (!matches(authorization, this.config.CRON_SECRET))
      throw new DomainError('unauthenticated', 'cron 인증 실패')
    return this.deadlines.run()
  }
}
