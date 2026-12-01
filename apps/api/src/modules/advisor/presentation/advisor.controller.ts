import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { ApiAcceptedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { RequestQueries } from '../application/request.queries.js'
import { RequestService } from '../application/request.service.js'
import {
  AiRequestDto,
  AiRequestPageDto,
  ConfirmScopeDto,
  CreateAdviceDto,
  CreatedAiRequestDto,
  ListAiRequestsQueryDto,
  ToolCallDto,
} from './dto/advisor.dto.js'

const requestId = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '요청 없음') })

@ApiTags('advisor')
@Controller('advisor/requests')
export class AdvisorController {
  constructor(
    @Inject(RequestService) private readonly requests: RequestService,
    @Inject(RequestQueries) private readonly queries: RequestQueries,
  ) {}

  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({
    type: CreatedAiRequestDto,
    description: '권고 요청(비동기, 007 FR-001). 같은 입력이 10분 안에 끝났으면 그 요청(reused)',
  })
  @ApiProblems(400, 401, 429, 503)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateAdviceDto) body: CreateAdviceDto,
  ): Promise<CreatedAiRequestDto> {
    return this.requests.createAdvice(subject, body)
  }

  @Get()
  @ApiOkResponse({ type: AiRequestPageDto, description: '내 권고 이력(FR-020)과 오늘 사용 수' })
  @ApiProblems(400, 401, 403)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ListAiRequestsQueryDto) query: ListAiRequestsQueryDto,
  ): Promise<AiRequestPageDto> {
    return this.queries.list(subject, {
      kind: query.kind,
      status: query.status,
      feedback: query.feedback,
      q: query.q,
      requesterId: query.requesterId,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Get(':id')
  @ApiOkResponse({ type: AiRequestDto, description: '진행·범위 제안·결과(폴링, FR-027). 요청자·audit.read' })
  @ApiProblems(401, 404)
  detail(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<AiRequestDto> {
    return this.queries.detail(subject, id) as Promise<AiRequestDto>
  }

  @Post(':id/scope')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '범위 확인·수정 → 조사 시작(US1-1)' })
  @ApiProblems(400, 401, 404, 409, 503)
  async scope(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(ConfirmScopeDto) body: ConfirmScopeDto,
  ): Promise<void> {
    await this.requests.confirmScope(subject, id, body)
  }

  @Post(':id/cancel')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '범위 확인 대기 중 취소' })
  @ApiProblems(401, 404, 409)
  async cancel(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<void> {
    await this.requests.cancel(subject, id)
  }

  @Post(':id/regenerate')
  @HttpCode(202)
  @ApiAcceptedResponse({ type: CreatedAiRequestDto, description: '다시 생성(FR-004) — 한도에 포함' })
  @ApiProblems(401, 404, 429, 503)
  regenerate(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
  ): Promise<CreatedAiRequestDto> {
    return this.requests.regenerate(subject, id)
  }

  @Get(':id/trace')
  @ApiOkResponse({ type: [ToolCallDto], description: '조사 기록(도구 호출, FR-013) — 요청자·audit.read' })
  @ApiProblems(401, 404)
  trace(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<ToolCallDto[]> {
    return this.queries.trace(subject, id)
  }
}
