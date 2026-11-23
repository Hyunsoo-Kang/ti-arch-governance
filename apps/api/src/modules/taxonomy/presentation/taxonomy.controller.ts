import { Controller, Delete, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { TaxonomyService } from '../application/taxonomy.service.js'
import {
  CreateTermDto,
  SuggestQueryDto,
  TagDto,
  TaxonomyTermDetailDto,
  TermsQueryDto,
  UpdateTermDto,
} from './dto/taxonomy.dto.js'

@ApiTags('taxonomy')
@Controller()
export class TaxonomyController {
  constructor(@Inject(TaxonomyService) private readonly taxonomy: TaxonomyService) {}

  @Get('taxonomy/terms')
  @ApiOkResponse({ type: [TaxonomyTermDetailDto] })
  @ApiProblems(400, 401)
  terms(@ValidQuery(TermsQueryDto) query: TermsQueryDto): Promise<TaxonomyTermDetailDto[]> {
    return this.taxonomy.list(query.scheme, query.includeInactive ?? false)
  }

  @Post('taxonomy/terms')
  @ApiCreatedResponse({ type: TaxonomyTermDetailDto, description: '기술 카테고리 추가 (관리자)' })
  @ApiProblems(400, 401, 403)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateTermDto) body: CreateTermDto,
  ): Promise<TaxonomyTermDetailDto> {
    return this.taxonomy.create(subject, body)
  }

  @Patch('taxonomy/terms/:termId')
  @ApiOkResponse({ type: TaxonomyTermDetailDto, description: '이름 변경·사용 중지 (관리자). 삭제는 없다' })
  @ApiProblems(400, 401, 403, 404)
  update(
    @CurrentSubject() subject: Subject,
    @Param('termId', new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '분류 없음') }))
    termId: string,
    @ValidBody(UpdateTermDto) body: UpdateTermDto,
  ): Promise<TaxonomyTermDetailDto> {
    if (
      body.label === undefined &&
      body.active === undefined &&
      body.specTemplate === undefined &&
      body.sortOrder === undefined
    )
      throw new DomainError('validation', '변경할 값이 없습니다', {
        errors: [{ field: 'label', message: '변경할 값이 없습니다' }],
      })
    return this.taxonomy.update(subject, termId, body)
  }

  @Delete('taxonomy/terms/:termId')
  @HttpCode(204)
  @ApiNoContentResponse({
    description: '쓰인 적 없는 기술 카테고리만 삭제 (관리자). 쓰인 값은 409(term-in-use)',
  })
  @ApiProblems(401, 403, 404, 409)
  async remove(
    @CurrentSubject() subject: Subject,
    @Param('termId', new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '분류 없음') }))
    termId: string,
  ): Promise<void> {
    await this.taxonomy.remove(subject, termId)
  }

  @Get('tags/suggest')
  @ApiOkResponse({ type: [TagDto], description: '최대 10개. 접두 일치를 먼저, 그다음 유사도 순' })
  @ApiProblems(400, 401)
  suggest(@ValidQuery(SuggestQueryDto) query: SuggestQueryDto): Promise<TagDto[]> {
    return this.taxonomy.suggest(query.q)
  }
}
