import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { CampaignOptions } from '../application/campaign-options.js'
import { CampaignsService } from '../application/campaigns.service.js'
import {
  AddTargetsDto,
  AssigneeOptionDto,
  AssigneeOptionsQueryDto,
  CampaignDto,
  CampaignInputDto,
  CampaignQueryDto,
  StartResultDto,
  TargetOptionsDto,
} from './dto/campaign.dto.js'

/** 평가 회차와 배정(US1, FR-005~FR-009) */
@ApiTags('compliance-campaigns')
@Controller('compliance')
export class ComplianceCampaignsController {
  constructor(
    @Inject(CampaignsService) private readonly campaigns: CampaignsService,
    @Inject(CampaignOptions) private readonly options: CampaignOptions,
  ) {}

  @Get('campaigns')
  @ApiOkResponse({ type: [CampaignDto], description: '평가 회차 목록(최근 순)' })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(CampaignQueryDto) query: CampaignQueryDto) {
    return this.campaigns.list(subject, { status: query.status, division: query.division })
  }

  @Post('campaigns')
  @ApiCreatedResponse({ type: CampaignDto, description: '회차 만들기 — 관리자, 아키텍트(자기 부문)' })
  @ApiProblems(400, 401, 403, 409)
  create(@CurrentSubject() subject: Subject, @ValidBody(CampaignInputDto) body: CampaignInputDto) {
    return this.campaigns.create(subject, body)
  }

  @Get('assignee-options')
  @ApiOkResponse({
    type: [AssigneeOptionDto],
    description: '배정 표 선택지(부문 아키텍트·수행팀, 기본 담당)',
  })
  @ApiProblems(400, 401, 403)
  assigneeOptions(
    @CurrentSubject() subject: Subject,
    @ValidQuery(AssigneeOptionsQueryDto) query: AssigneeOptionsQueryDto,
  ) {
    return this.options.assigneeOptions(subject, query.systemId)
  }

  @Get('campaigns/:id')
  @ApiOkResponse({ type: CampaignDto, description: '회차 상세(대상·평가 진행)' })
  @ApiProblems(401, 403, 404)
  get(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.campaigns.get(subject, id)
  }

  @Get('campaigns/:id/target-options')
  @ApiOkResponse({
    type: TargetOptionsDto,
    description: '대상 배정 표 선택지(부문 시스템·담당 후보·기본 담당)',
  })
  @ApiProblems(401, 403, 404)
  targetOptions(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.options.targetOptions(subject, id)
  }

  @Patch('campaigns/:id')
  @ApiOkResponse({ type: CampaignDto, description: '회차 고치기 — 준비 중은 전부, 진행 중은 이름·마감일만' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(CampaignInputDto) body: CampaignInputDto,
  ) {
    return this.campaigns.update(subject, id, body)
  }

  @Post('campaigns/:id/start')
  @HttpCode(200)
  @ApiOkResponse({ type: StartResultDto, description: '회차 시작 — 대상마다 CMP v1, 버전 고정, 멱등' })
  @ApiProblems(400, 401, 403, 404, 409)
  start(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.campaigns.start(subject, id)
  }

  @Post('campaigns/:id/targets')
  @HttpCode(200)
  @ApiOkResponse({ type: StartResultDto, description: '대상 더하기 — 진행 중이면 그 대상만 평가 생성' })
  @ApiProblems(400, 401, 403, 404, 409)
  addTargets(
    @CurrentSubject() subject: Subject,
    @Param('id', ParseUUIDPipe) id: string,
    @ValidBody(AddTargetsDto) body: AddTargetsDto,
  ) {
    return this.campaigns.addTargets(subject, id, body.targets)
  }

  @Post('campaigns/:id/close')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '회차 종료 — 관리자' })
  @ApiProblems(401, 403, 404, 409)
  close(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.campaigns.close(subject, id)
  }
}
