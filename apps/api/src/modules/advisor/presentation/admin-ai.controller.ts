import { Controller, Get, Headers, Inject, Put } from '@nestjs/common'
import { ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { AdvisorMetrics } from '../application/metrics.js'
import { SettingsService } from '../application/settings.service.js'
import { AiMetricsDto, AiMetricsQueryDto } from './dto/ai-metrics.dto.js'
import { AiSettingsDto, AiStatusDto, UpdateAiSettingsDto } from './dto/ai-settings.dto.js'

@ApiTags('advisor-admin')
@Controller()
export class AdminAiController {
  constructor(
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(AdvisorMetrics) private readonly metrics: AdvisorMetrics,
  ) {}

  @Get('advisor/status')
  @ApiOkResponse({ type: AiStatusDto, description: 'AI 기능 사용 가능 여부(메뉴·버튼 표시)' })
  @ApiProblems(401)
  async status(): Promise<AiStatusDto> {
    return { enabled: await this.settings.enabled() }
  }

  @Get('admin/ai/settings')
  @ApiOkResponse({ type: AiSettingsDto, description: 'AI 설정(FR-023) — 관리자' })
  @ApiProblems(401, 403)
  view(@CurrentSubject() subject: Subject): Promise<AiSettingsDto> {
    return this.settings.view(subject)
  }

  @Put('admin/ai/settings')
  @ApiHeader({ name: 'If-Match', required: true, description: '설정 etag' })
  @ApiOkResponse({ type: AiSettingsDto, description: 'AI 설정 변경 — 전후 값 감사(FR-026)' })
  @ApiProblems(400, 401, 403, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(UpdateAiSettingsDto) body: UpdateAiSettingsDto,
  ): Promise<AiSettingsDto> {
    return this.settings.update(subject, ifMatch, body)
  }

  @Get('admin/ai/metrics')
  @ApiOkResponse({ type: AiMetricsDto, description: '품질 지표(FR-022) — 관리자·아키텍트, 원문 없음' })
  @ApiProblems(400, 401, 403)
  summary(
    @CurrentSubject() subject: Subject,
    @ValidQuery(AiMetricsQueryDto) query: AiMetricsQueryDto,
  ): Promise<AiMetricsDto> {
    return this.metrics.summary(subject, query)
  }
}
