import { Controller, Get, Inject, Param, Post, Put } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ClientSolutionsService } from '../application/client-solutions.service.js'
import {
  ClientSolutionDto,
  ClientSolutionsDto,
  ClientSolutionsQueryDto,
  SaveClientSolutionDto,
  SolutionVersionDto,
  SuggestedSystemDto,
  SuggestSystemsQueryDto,
  UpdateClientSolutionDto,
} from './dto/client-solution.dto.js'

@ApiTags('clients')
@Controller('clients/:id/solutions')
export class ClientSolutionsController {
  constructor(@Inject(ClientSolutionsService) private readonly solutions: ClientSolutionsService) {}

  @Get()
  @ApiOkResponse({
    type: ClientSolutionsDto,
    description: '고객사 솔루션 전환 제약과 시스템별 전환 가능 범위 (064)',
  })
  @ApiProblems(400, 401, 404)
  list(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @ValidQuery(ClientSolutionsQueryDto) query: ClientSolutionsQueryDto,
  ): Promise<ClientSolutionsDto> {
    return this.solutions.list(subject, id, { includeRetired: query.includeRetired ?? false })
  }

  @Get('suggest-systems')
  @ApiOkResponse({
    type: [SuggestedSystemDto],
    description: '서버 구성(045)에 이 기술이 깔린 그 고객사 시스템 — 사용 시스템 추천',
  })
  @ApiProblems(400, 401, 404)
  suggest(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @ValidQuery(SuggestSystemsQueryDto) query: SuggestSystemsQueryDto,
  ): Promise<SuggestedSystemDto[]> {
    return this.solutions.suggestSystems(subject, id, query.technologyId)
  }

  @Post()
  @ApiCreatedResponse({ type: ClientSolutionDto, description: '만들기 — 관리자, 그 부문 아키텍트·수행팀' })
  @ApiProblems(400, 401, 403, 404, 409)
  create(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @ValidBody(SaveClientSolutionDto) body: SaveClientSolutionDto,
  ): Promise<ClientSolutionDto> {
    return this.solutions.create(subject, id, body)
  }

  @Put(':solutionId')
  @ApiOkResponse({ type: ClientSolutionDto, description: '전체 저장. version이 다르면 409' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @Param('solutionId', uuidOr404('솔루션 없음')) solutionId: string,
    @ValidBody(UpdateClientSolutionDto) body: UpdateClientSolutionDto,
  ): Promise<ClientSolutionDto> {
    return this.solutions.update(subject, id, solutionId, body)
  }

  @Post(':solutionId/retire')
  @ApiCreatedResponse({
    type: ClientSolutionDto,
    description: '사용 중지(지우지 않는다). version이 다르면 409',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  retire(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @Param('solutionId', uuidOr404('솔루션 없음')) solutionId: string,
    @ValidBody(SolutionVersionDto) body: SolutionVersionDto,
  ): Promise<ClientSolutionDto> {
    return this.solutions.setActive(subject, id, solutionId, { version: body.version, active: false })
  }

  @Post(':solutionId/restore')
  @ApiCreatedResponse({ type: ClientSolutionDto, description: '되살리기. version이 다르면 409' })
  @ApiProblems(400, 401, 403, 404, 409)
  restore(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @Param('solutionId', uuidOr404('솔루션 없음')) solutionId: string,
    @ValidBody(SolutionVersionDto) body: SolutionVersionDto,
  ): Promise<ClientSolutionDto> {
    return this.solutions.setActive(subject, id, solutionId, { version: body.version, active: true })
  }
}
