import { Controller, Get, Inject, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { RadarQuery } from '../application/radar-query.js'
import { BaselineExportDto, BaselineExportResultDto } from './dto/baseline-export.dto.js'
import { RadarDto, RadarQueryDto } from './dto/radar.dto.js'

@ApiTags('baselines')
@Controller('baselines')
export class RadarController {
  constructor(@Inject(RadarQuery) private readonly radar: RadarQuery) {}

  @Get('radar')
  @ApiOkResponse({
    type: RadarDto,
    description: '기술 기준표 — 카테고리 × 채택 수준, 재정의·충돌 표시 (FR-024~FR-026a)',
  })
  @ApiProblems(400, 401)
  get(@CurrentSubject() subject: Subject, @ValidQuery(RadarQueryDto) query: RadarQueryDto) {
    return this.radar.radar(subject, { area: query.area, division: query.division, clientId: query.clientId })
  }

  @Post('exports')
  @ApiCreatedResponse({
    type: BaselineExportResultDto,
    description: '반출 시작 — 권한 확인·감사 후 워터마크 값 (FR-027)',
  })
  @ApiProblems(400, 401, 403, 404)
  export(@CurrentSubject() subject: Subject, @ValidBody(BaselineExportDto) body: BaselineExportDto) {
    if (body.kind === 'radar')
      return this.radar.export(subject, {
        kind: 'radar',
        ...(body.area ? { area: body.area } : {}),
        ...(body.division ? { division: body.division } : {}),
      })
    if (!body.baselineCode || !body.versionNo)
      throw new DomainError('validation', '반출 대상 오류', {
        errors: [{ field: 'baselineCode', message: '기준선과 버전을 지정해 주세요' }],
      })
    return this.radar.export(subject, {
      kind: 'baseline',
      baselineCode: body.baselineCode,
      versionNo: body.versionNo,
    })
  }
}
