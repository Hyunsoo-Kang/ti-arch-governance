import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidQuery } from '../../../shared/http/valid-body.js'
import { SearchQuery } from '../application/search.query.js'
import { SearchHitDto, SearchQueryDto } from './dto/search.dto.js'

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(@Inject(SearchQuery) private readonly search: SearchQuery) {}

  @Get()
  @ApiOkResponse({ type: [SearchHitDto], description: '볼 수 있는 산출물만, 최대 20건' })
  @ApiProblems(400, 401)
  find(
    @CurrentSubject() subject: Subject,
    @ValidQuery(SearchQueryDto) query: SearchQueryDto,
  ): Promise<SearchHitDto[]> {
    return this.search.execute(subject, query.q)
  }
}
