import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidQuery } from '../../../shared/http/valid-body.js'
import { ProposalShelf } from '../application/proposal-shelf.js'
import { ProposalShelfDto, ProposalShelfQueryDto, SHELF_LIMIT } from './dto/proposal-shelf.dto.js'

/** 072 제안서 목록 */
@ApiTags('projects')
@Controller('project-proposals')
export class ProposalShelfController {
  constructor(@Inject(ProposalShelf) private readonly shelf: ProposalShelf) {}

  @Get()
  @ApiOkResponse({
    type: ProposalShelfDto,
    description: '볼 수 있는 프로젝트의 제안서와 진행. 시작한 것은 최근에 고친 순',
  })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ProposalShelfQueryDto) query: ProposalShelfQueryDto,
  ): Promise<ProposalShelfDto> {
    return this.shelf.list(subject, {
      q: query.q,
      started: query.started,
      projectId: query.projectId,
      page: query.page ?? 1,
      limit: query.limit ?? SHELF_LIMIT,
    })
  }
}
