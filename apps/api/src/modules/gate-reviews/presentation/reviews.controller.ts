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
  Put,
  Res,
} from '@nestjs/common'
import {
  ApiCreatedResponse,
  ApiExtraModels,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { UserRefDto } from '../../artifacts/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { CyclesService } from '../application/cycles.service.js'
import { FindingsService } from '../application/findings.service.js'
import { ReviewQueries } from '../application/review-queries.js'
import { RevReview } from '../application/review-profile.js'
import { ReviewReadiness } from '../application/review-readiness.js'
import { ReviewViews } from '../application/review-views.js'
import { ReviewWriter } from '../application/review-writer.js'
import {
  CompareQueryDto,
  CreatedReviewDto,
  CreateReviewDto,
  CycleDto,
  FindingDto,
  FindingInputDto,
  FindingTransitionDto,
  GateStatusDto,
  ReviewGroundCandidateDto,
  GroundCandidatesQueryDto,
  ListReviewsQueryDto,
  ReadinessDto,
  ReasonDto,
  ReplaceStageReviewerDto,
  RequestStagesDto,
  ReviewCompareDto,
  ReviewCompletionDto,
  ReviewDecideDto,
  ReviewDetailDto,
  ReviewExportDto,
  ReviewExportResultDto,
  ReviewPageDto,
  ReviewVersionDto,
  SaveReviewDraftDto,
  StageCandidatesDto,
  UpdateCycleDto,
  UpdateFindingDto,
} from './dto/review.dto.js'

const REV_CODE = { name: 'code', schema: { type: 'string', pattern: '^REV-[0-9]{4,}$' } } as const

/** 리뷰(005): 작성·사전 검사·순차 결재·지적사항·조회·회차 */
@ApiTags('reviews')
@ApiExtraModels(ReviewDetailDto)
@Controller()
export class ReviewsController {
  constructor(
    @Inject(ReviewWriter) private readonly writer: ReviewWriter,
    @Inject(ReviewReadiness) private readonly readiness: ReviewReadiness,
    @Inject(RevReview) private readonly review: RevReview,
    @Inject(ReviewViews) private readonly views: ReviewViews,
    @Inject(ReviewQueries) private readonly queries: ReviewQueries,
    @Inject(FindingsService) private readonly findings: FindingsService,
    @Inject(CyclesService) private readonly cycles: CyclesService,
  ) {}

  @Get('reviews')
  @ApiOkResponse({ type: ReviewPageDto, description: '리뷰 목록 (FR-030·FR-031)' })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListReviewsQueryDto) query: ListReviewsQueryDto) {
    return this.queries.search(subject, {
      status: query.status,
      result: query.result,
      division: query.division,
      systemId: query.systemId,
      cycleId: query.cycleId,
      gateId: query.gateId,
      needsReview: query.needsReview,
      openFindings: query.openFindings,
      q: query.q,
      project: query.project,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Post('reviews')
  @ApiCreatedResponse({ type: CreatedReviewDto, description: '리뷰 초안 만들기 (FR-006~FR-008)' })
  @ApiProblems(400, 401, 403, 404, 409)
  create(@CurrentSubject() subject: Subject, @ValidBody(CreateReviewDto) body: CreateReviewDto) {
    return this.writer.create(subject, body)
  }

  @Get('reviews/ground-candidates')
  @ApiOkResponse({
    type: [ReviewGroundCandidateDto],
    description: '근거 후보(승인 원칙·기준선·ADR, 시스템 ADR 우선) (FR-010)',
  })
  @ApiProblems(400, 401)
  groundCandidates(
    @CurrentSubject() subject: Subject,
    @ValidQuery(GroundCandidatesQueryDto) query: GroundCandidatesQueryDto,
  ) {
    return this.queries.groundCandidates(subject, { q: query.q, systemId: query.systemId })
  }

  @Get('reviews/:code')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: ReviewDetailDto, description: '상세(영업은 kind = progress) (FR-032)' })
  @ApiProblems(401, 404)
  detail(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.views.detail(subject, code)
  }

  @Get('reviews/:code/versions/:versionNo')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: ReviewVersionDto, description: '버전 하나' })
  @ApiProblems(401, 404)
  async version(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const view = await this.views.versionView(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Put('reviews/:code/versions/:versionNo')
  @ApiParam(REV_CODE)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({ type: ReviewVersionDto, description: '초안 저장(자동 저장) (FR-009~FR-012)' })
  @ApiProblems(400, 401, 403, 404, 409)
  async save(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(SaveReviewDraftDto) body: SaveReviewDraftDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.writer.saveDraft(subject, code, versionNo, ifMatch, {
      title: body.title,
      summary: body.summary,
      technologyIds: body.technologyIds,
      links: body.links.map((l) => ({ name: l.name, url: l.url })),
      answers: body.answers.map((a) => ({
        itemNo: a.itemNo,
        answer: a.answer,
        note: a.note,
        evidence: a.evidence.map((l) => ({ name: l.name, url: l.url })),
      })),
      grounds: body.grounds.map((g) => ({
        code: g.code,
        versionNo: g.versionNo,
        ...(g.itemNo ? { itemNo: g.itemNo } : {}),
      })),
    })
    const view = await this.views.versionView(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Get('reviews/:code/readiness')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: ReadinessDto, description: '사전 검사 (FR-014·FR-015)' })
  @ApiProblems(401, 404)
  async readinessOf(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    const { artifact } = await this.writer.loadLatest(subject, code)
    return this.readiness.of(artifact.snapshot.id, artifact.latest)
  }

  @Get('reviews/:code/versions/:versionNo/stage-candidates')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: [StageCandidatesDto], description: '단계별 결재자 후보 (FR-016)' })
  @ApiProblems(401, 404)
  async stageCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    const stages = await this.review.stageCandidates(subject, code, versionNo)
    return stages.map((s) => ({
      order: s.order,
      name: s.name,
      area: s.area,
      candidates: s.candidates.map((c) => ({ id: c.userId, name: c.name, active: true })),
    }))
  }

  @Post('reviews/:code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiHeader({ name: 'If-Match', required: false, description: '버전 ETag' })
  @ApiNoContentResponse({ description: '결재 요청 — 1단계 결재자에게 할 일 (FR-014·FR-016)' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async request(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(RequestStagesDto) body: RequestStagesDto,
  ): Promise<void> {
    await this.review.request(subject, code, versionNo, ifMatch, body.stages)
  }

  @Delete('reviews/:code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiNoContentResponse({ description: '결재 요청 철회 (FR-020)' })
  @ApiProblems(401, 403, 404, 409)
  async withdraw(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<void> {
    await this.review.withdraw(subject, code, versionNo)
  }

  @Put('reviews/:code/versions/:versionNo/stages/:order/reviewer')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiNoContentResponse({ description: '단계 결재자 재지정 (FR-020)' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async replace(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Param('order', ParseIntPipe) order: number,
    @ValidBody(ReplaceStageReviewerDto) body: ReplaceStageReviewerDto,
  ): Promise<void> {
    await this.review.replaceStageReviewer(subject, code, versionNo, order, body.userId)
  }

  @Post('reviews/:code/versions/:versionNo/decisions')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiNoContentResponse({ description: '현재 단계 결재 (FR-017~FR-019)' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async decide(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(ReviewDecideDto) body: ReviewDecideDto,
  ): Promise<void> {
    await this.review.decide(subject, code, versionNo, {
      decision: body.decision,
      comment: body.comment,
      acknowledgeUnresolved: body.acknowledgeUnresolved,
      extra: body.result,
    })
  }

  @Post('reviews/:code/revision')
  @ApiParam(REV_CODE)
  @ApiCreatedResponse({ type: ReviewVersionDto, description: '재리뷰 — 새 버전 초안 (FR-028)' })
  @ApiProblems(401, 403, 404, 409)
  async revise(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    const { versionNo } = await this.writer.revise(subject, code)
    return this.views.versionView(subject, code, versionNo)
  }

  @Post('reviews/:code/discard')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiNoContentResponse({ description: '미승인 리뷰 폐기 (FR-029)' })
  @ApiProblems(400, 401, 403, 404, 409)
  async discard(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReasonDto) body: ReasonDto,
  ): Promise<void> {
    await this.review.discard(subject, code, body.reason)
  }

  @Post('reviews/:code/review-completion')
  @HttpCode(204)
  @ApiParam(REV_CODE)
  @ApiNoContentResponse({ description: '재검토 완료 (FR-027)' })
  @ApiProblems(400, 401, 403, 404)
  async complete(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReviewCompletionDto) body: ReviewCompletionDto,
  ): Promise<void> {
    await this.review.clearNeedsReview(subject, code, body.versionNo, body.comment)
  }

  @Get('reviews/:code/compare')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: ReviewCompareDto, description: '버전 비교 (FR-032)' })
  @ApiProblems(400, 401, 404)
  compare(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidQuery(CompareQueryDto) query: CompareQueryDto,
  ) {
    return this.views.compare(subject, code, query.from, query.to)
  }

  @Post('reviews/:code/export')
  @ApiParam(REV_CODE)
  @ApiCreatedResponse({ type: ReviewExportResultDto, description: '인쇄용 반출 기록 (FR-038)' })
  @ApiProblems(400, 401, 403, 404)
  export(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReviewExportDto) body: ReviewExportDto,
  ) {
    return this.views.export(subject, code, body.versionNo)
  }

  @Get('reviews/:code/findings')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: [FindingDto], description: '지적사항 (FR-022)' })
  @ApiProblems(401, 404)
  findingsOf(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.findings.list(subject, code)
  }

  @Get('reviews/:code/finding-assignees')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: [UserRefDto], description: '지적사항 조치 담당자 후보 (FR-022)' })
  @ApiProblems(401, 404)
  findingAssignees(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.findings.assigneeCandidates(subject, code)
  }

  @Post('reviews/:code/findings')
  @ApiParam(REV_CODE)
  @ApiCreatedResponse({ type: FindingDto, description: '지적사항 만들기 (FR-022·FR-024)' })
  @ApiProblems(400, 401, 403, 404, 409)
  addFinding(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(FindingInputDto) body: FindingInputDto,
  ) {
    return this.findings.create(subject, code, body)
  }

  @Patch('reviews/:code/findings/:no')
  @ApiParam(REV_CODE)
  @ApiOkResponse({ type: FindingDto, description: '열린 지적사항 고치기' })
  @ApiProblems(400, 401, 403, 404, 409)
  updateFinding(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('no', ParseIntPipe) no: number,
    @ValidBody(UpdateFindingDto) body: UpdateFindingDto,
  ) {
    return this.findings.update(subject, code, no, body)
  }

  @Post('reviews/:code/findings/:no/transitions')
  @ApiParam(REV_CODE)
  @ApiCreatedResponse({ type: FindingDto, description: '조치함·종결·다시 열기·수용 (FR-023·FR-025)' })
  @ApiProblems(400, 401, 403, 404, 409)
  transition(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('no', ParseIntPipe) no: number,
    @ValidBody(FindingTransitionDto) body: FindingTransitionDto,
  ) {
    return this.findings.transition(subject, code, no, body)
  }

  @Get('systems/:systemId/review-cycles')
  @ApiOkResponse({ type: [CycleDto], description: '시스템의 리뷰 회차 (FR-006a)' })
  @ApiProblems(401, 403, 404)
  async cyclesOf(@CurrentSubject() subject: Subject, @Param('systemId', ParseUUIDPipe) systemId: string) {
    return (await this.cycles.list(subject, systemId)).map(cycleView)
  }

  @Patch('review-cycles/:cycleId')
  @ApiOkResponse({ type: CycleDto, description: '회차 이름·기간·종료 (부문 아키텍트·관리자)' })
  @ApiProblems(400, 401, 403, 404, 409)
  async updateCycle(
    @CurrentSubject() subject: Subject,
    @Param('cycleId', ParseUUIDPipe) cycleId: string,
    @ValidBody(UpdateCycleDto) body: UpdateCycleDto,
  ) {
    return cycleView(await this.cycles.update(subject, cycleId, body))
  }

  @Get('review-cycles/:cycleId/gates')
  @ApiOkResponse({ type: [GateStatusDto], description: '회차의 게이트 현황 (FR-033)' })
  @ApiProblems(401, 403, 404)
  gates(@CurrentSubject() subject: Subject, @Param('cycleId', ParseUUIDPipe) cycleId: string) {
    return this.views.gateStatus(subject, cycleId)
  }
}

function cycleView<T extends { startsOn: Date | null; endsOn: Date | null }>(cycle: T) {
  return {
    ...cycle,
    startsOn: cycle.startsOn?.toISOString().slice(0, 10) ?? null,
    endsOn: cycle.endsOn?.toISOString().slice(0, 10) ?? null,
  }
}
