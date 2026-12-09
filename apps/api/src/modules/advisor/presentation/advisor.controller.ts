import { Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common'
import {
  ApiAcceptedResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ApplicationsService } from '../application/applications.service.js'
import { AdviceFollowUpQuery } from '../application/follow-up.query.js'
import { FollowUpDto } from './dto/follow-up.dto.js'
import { RequestQueries } from '../application/request.queries.js'
import { RequestService } from '../application/request.service.js'
import {
  AdrDraftPreviewDto,
  AdrPreviewQueryDto,
  CreatedAdrDraftDto,
  ProvenanceDto,
  RecordApplicationDto,
} from './dto/adr-application.dto.js'
import {
  AiRequestDto,
  AiRequestPageDto,
  ConfirmScopeDto,
  CreateAdviceDto,
  CreatedAiRequestDto,
  FeedbackDto,
  ListAiRequestsQueryDto,
  ToolCallDto,
} from './dto/ai-request.dto.js'
import { LastCheckDto, ResolveFindingDto } from './dto/draft-check.dto.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'

const requestId = uuidOr404('요청 없음')

@ApiTags('advisor')
@Controller('advisor/requests')
export class AdvisorController {
  constructor(
    @Inject(AdviceFollowUpQuery) private readonly followUps: AdviceFollowUpQuery,
    @Inject(RequestService) private readonly requests: RequestService,
    @Inject(RequestQueries) private readonly queries: RequestQueries,
    @Inject(ApplicationsService) private readonly applications: ApplicationsService,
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
    if (body.kind === 'draft_check') return this.requests.createDraftCheck(subject, body.target ?? '')
    const { stage, projectDocuments, strategyNote, ...advice } = body
    if (body.kind === 'proposal' || stage === 'proposal')
      return this.requests.createProposal(subject, {
        projectCode: body.projectCode,
        projectDocuments,
        strategyNote,
        basedOnId: body.basedOnId,
      })
    return this.requests.createAdvice(subject, { ...advice, ...(stage ? { stage } : {}) })
  }

  @Patch(':id/findings/:seq')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '초안 점검 지적 무시·되돌림(FR-016) — 요청자' })
  @ApiProblems(400, 401, 404)
  async resolve(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @Param('seq', ParseIntPipe) seq: number,
    @ValidBody(ResolveFindingDto) body: ResolveFindingDto,
  ): Promise<void> {
    await this.requests.resolveFinding(subject, id, seq, body.resolution)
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
    return this.queries.detail(subject, id)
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

  @Get(':id/adr-draft-preview')
  @ApiOkResponse({ type: AdrDraftPreviewDto, description: 'ADR 초안 미리보기 — 아무것도 만들지 않음(US5-1)' })
  @ApiProblems(400, 401, 403, 404)
  preview(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidQuery(AdrPreviewQueryDto) query: AdrPreviewQueryDto,
  ): Promise<AdrDraftPreviewDto> {
    return this.applications.preview(subject, id, query.claims.split(','))
  }

  @Post(':id/adr-draft')
  @ApiCreatedResponse({
    type: CreatedAdrDraftDto,
    description: '확인한 미리보기로 ADR 초안 만들기(FR-017) — 004 규칙·권한',
  })
  @ApiProblems(400, 401, 403, 404)
  createAdr(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(AdrDraftPreviewDto) body: AdrDraftPreviewDto,
  ): Promise<CreatedAdrDraftDto> {
    return this.applications.createAdr(subject, id, body)
  }

  @Post(':id/applications')
  @HttpCode(201)
  @ApiCreatedResponse({ description: '근거 추가 출처 기록(FR-018·FR-019) — 초안 저장 뒤' })
  @ApiProblems(400, 401, 404)
  async apply(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(RecordApplicationDto) body: RecordApplicationDto,
  ): Promise<void> {
    await this.applications.recordGround(subject, id, body)
  }

  @Put(':id/feedback')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '평가 남기기·고치기(FR-021) — 요청자' })
  @ApiProblems(400, 401, 404)
  async feedback(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(FeedbackDto) body: FeedbackDto,
  ): Promise<void> {
    await this.requests.feedback(subject, id, body)
  }

  @Get(':id/follow-up')
  @ApiOkResponse({
    type: FollowUpDto,
    description:
      '050 권고 이후 추적: 기술 판정·제안 방향·정해야 할 것이 ADR로 결정됐는지(지금 상태) — 요청자·audit.read',
  })
  @ApiProblems(401, 404)
  followUp(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<FollowUpDto> {
    return this.followUps.forRequest(subject, id)
  }

  @Get(':id/trace')
  @ApiOkResponse({ type: [ToolCallDto], description: '조사 기록(도구 호출, FR-013) — 요청자·audit.read' })
  @ApiProblems(401, 404)
  trace(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<ToolCallDto[]> {
    return this.queries.trace(subject, id)
  }
}

@ApiTags('advisor')
@Controller('advisor/drafts')
export class AdvisorDraftsController {
  constructor(
    @Inject(RequestQueries) private readonly queries: RequestQueries,
    @Inject(ApplicationsService) private readonly applications: ApplicationsService,
  ) {}

  @Get(':code/v/:versionNo/provenance')
  @ApiOkResponse({
    type: [ProvenanceDto],
    description: '이 버전에 남은 AI 제안 출처(FR-019) — 산출물을 볼 수 있는 사람',
  })
  @ApiProblems(401, 404)
  provenance(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<ProvenanceDto[]> {
    return this.applications.provenance(subject, code, versionNo)
  }

  @Get(':code/v/:versionNo/last-check')
  @ApiOkResponse({
    type: LastCheckDto,
    description: '초안의 마지막 AI 점검 시각·남은 지적 수(FR-015) — 초안을 볼 수 있는 사람',
  })
  @ApiProblems(401, 404)
  lastCheck(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<LastCheckDto> {
    return this.queries.lastCheck(subject, code, versionNo)
  }
}
