import { Controller, Get, Headers, HttpCode, Inject, Param, Post, Put } from '@nestjs/common'
import { ApiExcludeEndpoint, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, Public, requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { assertCronAuthorized } from '../../../shared/http/cron-auth.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { TechIntelSourcesAdmin } from '../application/tech-intel-sources-admin.js'
import { type TechIntelRunResult, TechIntelSync } from '../application/tech-intel-sync.js'
import { TechIntelRunDto, TechIntelSourceDto, TechIntelSourceViewDto } from './dto/tech-intel.dto.js'

@ApiTags('tech-intel')
@Controller()
export class TechIntelController {
  constructor(
    @Inject(TechIntelSync) private readonly sync: TechIntelSync,
    @Inject(TechIntelSourcesAdmin) private readonly sources: TechIntelSourcesAdmin,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** 매일 Vercel Cron이 부른다(043) */
  @Get('internal/cron/tech-intel')
  @Public()
  @ApiExcludeEndpoint()
  cron(@Headers('authorization') authorization: string | undefined): Promise<TechIntelRunResult> {
    assertCronAuthorized(authorization, this.config.CRON_SECRET)
    return this.sync.run()
  }

  @Post('tech-intel/run')
  @HttpCode(200)
  @ApiOkResponse({
    type: TechIntelRunDto,
    description: '기술 동향을 지금 확인(관리자). 새 소식은 웹훅으로 알린다',
  })
  @ApiProblems(401, 403)
  run(@CurrentSubject() subject: Subject): Promise<TechIntelRunResult> {
    requireAdmin(subject, 'technology.manage')
    return this.sync.run()
  }

  @Put('technologies/:id/intel-source')
  @ApiOkResponse({
    type: TechIntelSourceViewDto,
    description: '기술의 동향 출처를 정한다(관리자). 둘 다 null이면 자동 연결로 돌아간다',
  })
  @ApiProblems(400, 401, 403, 404)
  setSource(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('기술 없음')) id: string,
    @ValidBody(TechIntelSourceDto) body: TechIntelSourceDto,
  ): Promise<TechIntelSourceViewDto> {
    return this.sources.set(subject, id, body)
  }
}
