import { Controller, Get, HttpCode, Inject, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { PrincipleCatalog } from '../application/principle-catalog.js'
import {
  CatalogAreaDto,
  CatalogMoveDto,
  CatalogQueryDto,
  ExportRequestDto,
  ExportResultDto,
} from './dto/catalog.dto.js'

@ApiTags('principles')
@Controller('principles')
export class CatalogController {
  constructor(@Inject(PrincipleCatalog) private readonly catalog: PrincipleCatalog) {}

  @Get('catalog')
  @ApiOkResponse({ type: [CatalogAreaDto], description: '볼 수 있는 최신 승인본, 영역별 카탈로그 순서' })
  @ApiProblems(400, 401)
  read(@CurrentSubject() subject: Subject, @ValidQuery(CatalogQueryDto) query: CatalogQueryDto) {
    return this.catalog.catalog(subject, query.division, query.project)
  }

  @Post('catalog/moves')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '옮김' })
  @ApiProblems(400, 401, 403, 404)
  async move(
    @CurrentSubject() subject: Subject,
    @ValidBody(CatalogMoveDto) body: CatalogMoveDto,
  ): Promise<void> {
    await this.catalog.move(subject, body.code, body.after ?? null)
  }

  @Post('exports')
  @ApiCreatedResponse({ type: ExportResultDto, description: '반출 기록 후 워터마크 값과 내용' })
  @ApiProblems(400, 401, 403, 404)
  export(@CurrentSubject() subject: Subject, @ValidBody(ExportRequestDto) body: ExportRequestDto) {
    return this.catalog.export(subject, body)
  }
}
