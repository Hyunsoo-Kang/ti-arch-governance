import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
} from '@nestjs/common'
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { AddReviewersDto, CandidateDto, DecideDto } from '../../reviews/index.js'
import { normalizeTagName } from '../../taxonomy/index.js'
import { AdrExports } from '../application/adr-exports.js'
import { AdrQueries } from '../application/adr-queries.js'
import { AdrReview } from '../application/adr-review.js'
import { AdrViews } from '../application/adr-views.js'
import { AdrWriter } from '../application/adr-writer.js'
import type { AdrScope } from '../domain/adr-body.js'
import {
  AdrCandidatesQueryDto,
  AdrClearNeedsReviewDto,
  AdrDeprecationDto,
  AdrDetailDto,
  AdrExportDto,
  AdrExportResultDto,
  AdrGraphDto,
  AdrPageDto,
  AdrRequestReviewDto,
  AdrSummaryDto,
  AdrTimelineEventDto,
  AdrTimelineQueryDto,
  AdrVersionDto,
  CreateAdrDto,
  CreatedAdrDto,
  EditAdrDraftDto,
  GroundCandidateDto,
  ListAdrsQueryDto,
  ReturnProposalDto,
  SupersedeCandidateDto,
  TechnologyDecisionCountsQueryDto,
  type AdrScopeDto,
} from './dto/adr.dto.js'

export const ADR_CODE_PARAM = {
  name: 'code',
  schema: { type: 'string', pattern: '^ADR-[0-9]{4,}$' },
} as const

const toScope = (scope: AdrScopeDto): AdrScope =>
  (scope.kind === 'common' ? { kind: 'common' } : { kind: 'divisions', codes: scope.codes ?? [] }) as AdrScope

@ApiTags('adrs')
@Controller()
export class AdrsController {
  constructor(
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(AdrReview) private readonly review: AdrReview,
    @Inject(AdrViews) private readonly views: AdrViews,
    @Inject(AdrQueries) private readonly queries: AdrQueries,
    @Inject(AdrExports) private readonly exports: AdrExports,
  ) {}

  @Get('adrs')
  @ApiOkResponse({ type: AdrPageDto, description: 'ADR 목록 (FR-019·FR-020)' })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListAdrsQueryDto) query: ListAdrsQueryDto) {
    return this.queries.search(subject, {
      status: query.status,
      division: query.division,
      area: query.area,
      systemId: query.systemId,
      technologyId: query.technologyId,
      termId: query.termId,
      tag: query.tag ? normalizeTagName(query.tag) : undefined,
      q: query.q,
      includeRetired: query.includeRetired,
      project: query.project,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Post('adrs')
  @ApiCreatedResponse({
    type: CreatedAdrDto,
    description: 'ADR 초안 만들기. 아키텍트가 아니면 제안 (FR-001·FR-002)',
  })
  @ApiProblems(400, 401, 403)
  create(@CurrentSubject() subject: Subject, @ValidBody(CreateAdrDto) body: CreateAdrDto) {
    return this.writer.create(subject, {
      area: body.area,
      title: body.title,
      scope: toScope(body.scope),
      ...(body.projectCode ? { projectCode: body.projectCode } : {}),
    })
  }

  @Post('adrs/exports')
  @ApiCreatedResponse({
    type: AdrExportResultDto,
    description: 'ADR 하나 반출 — 아키텍트·관리자, 감사 (FR-031)',
  })
  @ApiProblems(400, 401, 403, 404)
  export(@CurrentSubject() subject: Subject, @ValidBody(AdrExportDto) body: AdrExportDto) {
    return this.exports.export(subject, body.code, body.versionNo)
  }

  @Get('adrs/timeline')
  @ApiOkResponse({
    type: [AdrTimelineEventDto],
    description: '시스템 또는 기술 하나의 결정 타임라인 (FR-027)',
  })
  @ApiProblems(400, 401)
  timeline(@CurrentSubject() subject: Subject, @ValidQuery(AdrTimelineQueryDto) query: AdrTimelineQueryDto) {
    return this.queries.timeline(subject, { systemId: query.systemId, technologyId: query.technologyId })
  }

  @Get('adrs/:code/graph')
  @ApiOkResponse({
    type: AdrGraphDto,
    description: '관계 보기 — 대체 사슬·근거·같은 기술 ADR, 최대 50노드 (FR-026)',
  })
  @ApiProblems(401, 404)
  graph(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.queries.graph(subject, code)
  }

  @Get('adrs/technology-decision-counts')
  @ApiOkResponse({
    description: '기술별 "이 기술을 다룬 결정" 건수 — 볼 수 있는 승인 ADR, 0건은 생략 (FR-025)',
    schema: { type: 'object', additionalProperties: { type: 'integer' } },
  })
  @ApiProblems(400, 401)
  technologyDecisionCounts(
    @CurrentSubject() subject: Subject,
    @ValidQuery(TechnologyDecisionCountsQueryDto) query: TechnologyDecisionCountsQueryDto,
  ): Promise<Record<string, number>> {
    return this.queries.technologyDecisionCounts(subject, query.ids)
  }

  @Get('technologies/:id/decisions')
  @ApiOkResponse({ type: [AdrSummaryDto], description: '이 기술을 다룬 승인 ADR — 대체·폐기 구분 (FR-025)' })
  @ApiProblems(401, 404)
  technologyDecisions(@CurrentSubject() subject: Subject, @Param('id', ParseUUIDPipe) id: string) {
    return this.queries.technologyDecisions(subject, id)
  }

  @Get('adrs/:code')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({
    type: AdrDetailDto,
    description: '현재 승인본(없으면 최신), 버전 이력, 대체 관계, 참조 산출물 (FR-021)',
  })
  @ApiProblems(401, 404)
  async detail(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdrDetailDto> {
    const view = await this.queries.detail(subject, code)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Get('adrs/:code/versions/:versionNo')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({ type: AdrVersionDto, description: '버전 본문·근거·기준선 대비·사전 검사 (FR-022)' })
  @ApiProblems(401, 404)
  async version(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdrVersionDto> {
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Patch('adrs/:code/versions/:versionNo')
  @ApiParam(ADR_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({ type: AdrVersionDto, description: '초안 저장(자동 저장 포함). 새 대안에 번호가 매겨진다' })
  @ApiProblems(400, 401, 403, 404, 409)
  async saveDraft(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(EditAdrDraftDto) body: EditAdrDraftDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdrVersionDto> {
    await this.writer.saveDraft(subject, code, versionNo, ifMatch, {
      title: body.title,
      scope: toScope(body.scope),
      context: body.context,
      drivers: body.drivers,
      options: body.options.map((o) => ({
        no: o.no,
        name: o.name,
        description: o.description,
        pros: o.pros,
        cons: o.cons,
      })),
      decision: body.decision
        ? { optionKey: body.decision.optionKey, rationale: body.decision.rationale }
        : null,
      consequences: body.consequences,
      technologyIds: body.technologyIds,
      systemIds: body.systemIds,
      grounds: body.grounds,
      supersedes: body.supersedes,
    })
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Post('adrs/:code/takeover')
  @HttpCode(200)
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({
    type: AdrDetailDto,
    description: '제안 넘겨받기 — 범위·영역 아키텍트가 담당자가 됨 (FR-001a)',
  })
  @ApiProblems(401, 403, 404, 409)
  async takeover(@CurrentSubject() subject: Subject, @Param('code') code: string): Promise<AdrDetailDto> {
    await this.writer.takeover(subject, code)
    return this.queries.detail(subject, code)
  }

  @Post('adrs/:code/proposal-return')
  @HttpCode(204)
  @ApiParam(ADR_CODE_PARAM)
  @ApiNoContentResponse({
    description: '제안 돌려보내기 — 사유 10자 이상, 제안 폐기 + 작성자 알림 (FR-001a)',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async returnProposal(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReturnProposalDto) body: ReturnProposalDto,
  ): Promise<void> {
    await this.writer.returnProposal(subject, code, body.reason)
  }

  @Post('adrs/:code/supersede-draft')
  @ApiParam(ADR_CODE_PARAM)
  @ApiCreatedResponse({
    type: CreatedAdrDto,
    description: '이 ADR을 대체하는 새 ADR 초안 — 내용 복사 + supersedes 지정',
  })
  @ApiProblems(401, 403, 404, 409)
  async supersedeDraft(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    const { code: created } = await this.writer.supersedeDraft(subject, code)
    return { code: created, proposal: false }
  }

  @Get('adrs/:code/versions/:versionNo/grounds-candidates')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({
    type: [GroundCandidateDto],
    description: '근거 후보 — 승인 원칙 버전, 승인 기준선 버전과 유효 항목 (FR-006)',
  })
  @ApiProblems(401, 404)
  groundsCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidQuery(AdrCandidatesQueryDto) query: AdrCandidatesQueryDto,
  ) {
    return this.queries.groundsCandidates(subject, code, versionNo, query.q, query.kind)
  }

  @Get('adrs/:code/versions/:versionNo/supersede-candidates')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({
    type: [SupersedeCandidateDto],
    description: '대체할 ADR 후보 — 자기·이미 대체됨·순환 제외 (FR-016)',
  })
  @ApiProblems(401, 404)
  supersedeCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidQuery(AdrCandidatesQueryDto) query: AdrCandidatesQueryDto,
  ) {
    return this.queries.supersedeCandidates(subject, code, versionNo, query.q)
  }

  @Get('adrs/:code/versions/:versionNo/reviewer-candidates')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({
    type: [CandidateDto],
    description: '작성자·편집자 제외, 주 영역·범위 아키텍트 + 기준선 검토자 요건 아키텍트',
  })
  @ApiProblems(401, 404)
  reviewerCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    return this.review.candidates(subject, code, versionNo)
  }

  @Post('adrs/:code/versions/:versionNo/review-request')
  @ApiParam(ADR_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: false, description: '버전 ETag' })
  @ApiCreatedResponse({ type: AdrVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async requestReview(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(AdrRequestReviewDto) body: AdrRequestReviewDto,
  ): Promise<AdrVersionDto> {
    await this.review.request(subject, code, versionNo, ifMatch, body.reviewerIds, body.exceptionReason)
    return this.views.version(subject, code, versionNo)
  }

  @Delete('adrs/:code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(ADR_CODE_PARAM)
  @ApiNoContentResponse({ description: '작성 중으로 돌아감' })
  @ApiProblems(401, 403, 404, 409)
  async withdraw(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<void> {
    await this.review.withdraw(subject, code, versionNo)
  }

  @Post('adrs/:code/versions/:versionNo/review-request/reviewers')
  @HttpCode(200)
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({ type: AdrVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async addReviewers(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(AddReviewersDto) body: AddReviewersDto,
  ): Promise<AdrVersionDto> {
    await this.review.addReviewers(subject, code, versionNo, body.userIds)
    return this.views.version(subject, code, versionNo)
  }

  @Delete('adrs/:code/versions/:versionNo/review-request/reviewers/:userId')
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({ type: AdrVersionDto })
  @ApiProblems(401, 403, 404, 409)
  async removeReviewer(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<AdrVersionDto> {
    await this.review.removeReviewer(subject, code, versionNo, userId)
    return this.views.version(subject, code, versionNo)
  }

  @Post('adrs/:code/versions/:versionNo/decisions')
  @HttpCode(200)
  @ApiParam(ADR_CODE_PARAM)
  @ApiOkResponse({ type: AdrVersionDto, description: '전원 승인이면 status=approved, 대체 적용' })
  @ApiProblems(400, 401, 403, 404, 409)
  async decide(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(DecideDto) body: DecideDto,
  ): Promise<AdrVersionDto> {
    await this.review.decide(subject, code, versionNo, body)
    return this.views.version(subject, code, versionNo)
  }

  @Post('adrs/:code/revisions')
  @ApiParam(ADR_CODE_PARAM)
  @ApiCreatedResponse({ type: AdrVersionDto, description: '새 개정 초안(근거·대체 복사, 결정 고정)' })
  @ApiOkResponse({ type: AdrVersionDto, description: '이미 있는 개정 초안' })
  @ApiProblems(401, 403, 404, 409)
  async revise(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdrVersionDto> {
    const { versionNo, created } = await this.writer.revise(subject, code)
    res.status(created ? 201 : 200)
    return this.views.version(subject, code, versionNo)
  }

  @Post('adrs/:code/deprecation-request')
  @ApiParam(ADR_CODE_PARAM)
  @ApiCreatedResponse({ description: '폐기 검토 요청' })
  @ApiNoContentResponse({ description: '승인된 적 없는 초안을 바로 폐기' })
  @ApiProblems(400, 401, 403, 404, 409)
  async deprecate(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(AdrDeprecationDto) body: AdrDeprecationDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await this.review.requestDeprecation(subject, code, body)
    res.status(result === 'deprecated' ? 204 : 201)
  }

  @Delete('adrs/:code/versions/:versionNo/needs-review')
  @HttpCode(204)
  @ApiParam(ADR_CODE_PARAM)
  @ApiNoContentResponse({ description: '재검토 완료 — 같은 영역 아키텍트, 의견 10자 이상 (FR-018)' })
  @ApiProblems(400, 401, 403, 404)
  async clearNeedsReview(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(AdrClearNeedsReviewDto) body: AdrClearNeedsReviewDto,
  ): Promise<void> {
    await this.review.clearNeedsReview(subject, code, versionNo, body.reason)
  }
}
