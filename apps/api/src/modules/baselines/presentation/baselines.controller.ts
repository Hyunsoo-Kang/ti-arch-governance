import { ScopeResolver } from '../../../shared/scope/scope-resolver.js'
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
import { AddReviewersDto, CandidateDto, DecideDto, RequestReviewDto } from '../../reviews/index.js'
import { BaselineCandidates } from '../application/baseline-candidates.js'
import { BaselineQueries } from '../application/baseline-queries.js'
import { BaselineReview } from '../application/baseline-review.js'
import { BaselineViews } from '../application/baseline-views.js'
import { BaselineWriter } from '../application/baseline-writer.js'
import { CandidatesQueryDto, ReferenceCandidateDto } from './dto/baseline-candidates.dto.js'
import { BaselineDetailDto } from './dto/baseline-detail.dto.js'
import {
  CopyBaselineDto,
  CreateBaselineDto,
  CreatedBaselineDto,
  EditBaselineDraftDto,
} from './dto/baseline-draft.dto.js'
import { BaselinePageDto, ListBaselinesQueryDto } from './dto/baseline-list.dto.js'
import { BaselineDeprecationDto, ClearNeedsReviewDto } from './dto/baseline-review.dto.js'
import { BaselineVersionDto } from './dto/baseline-version.dto.js'
import { toDraftChange, toListFilter, toScope } from './baseline.mapper.js'

export const BASELINE_CODE_PARAM = {
  name: 'code',
  schema: { type: 'string', pattern: '^BSL-(AA|TA|DA)-[0-9]{4,}$' },
} as const

@ApiTags('baselines')
@Controller('baselines')
export class BaselinesController {
  constructor(
    @Inject(BaselineWriter) private readonly writer: BaselineWriter,
    @Inject(ScopeResolver) private readonly scopes: ScopeResolver,
    @Inject(BaselineReview) private readonly review: BaselineReview,
    @Inject(BaselineViews) private readonly views: BaselineViews,
    @Inject(BaselineQueries) private readonly queries: BaselineQueries,
    @Inject(BaselineCandidates) private readonly candidates: BaselineCandidates,
  ) {}

  @Get()
  @ApiOkResponse({ type: BaselinePageDto, description: '기준선 목록 (FR-017·FR-018)' })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListBaselinesQueryDto) query: ListBaselinesQueryDto) {
    return this.queries.search(subject, toListFilter(query))
  }

  @Get(':code')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({
    type: BaselineDetailDto,
    description: '현재 승인본(없으면 최신), 버전 이력, 참조 양방향 (FR-019)',
  })
  @ApiProblems(401, 404)
  async detail(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BaselineDetailDto> {
    const view = await this.queries.detail(subject, code)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Post(':code/copies')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiCreatedResponse({
    type: CreatedBaselineDto,
    description: '승인본 내용으로 새 초안(053). 출처가 남는다',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async copy(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(CopyBaselineDto) body: CopyBaselineDto,
  ) {
    return this.writer.copy(subject, code, await this.scopes.resolve(toScope(body.scope)))
  }

  @Post()
  @ApiCreatedResponse({ type: CreatedBaselineDto, description: '기준선 초안 만들기 (FR-001·FR-002·FR-010)' })
  @ApiProblems(400, 401, 403)
  async create(@CurrentSubject() subject: Subject, @ValidBody(CreateBaselineDto) body: CreateBaselineDto) {
    return this.writer.create(subject, {
      area: body.area,
      name: body.name,
      scope: await this.scopes.resolve(toScope(body.scope)),
      overview: body.overview,
    })
  }

  @Get(':code/versions/:versionNo')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: BaselineVersionDto, description: '유효 항목(상속·재정의·추가)과 사전 검사 포함' })
  @ApiProblems(401, 404)
  async version(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BaselineVersionDto> {
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Patch(':code/versions/:versionNo')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({
    type: BaselineVersionDto,
    description: '초안 저장(자동 저장 포함). 새 항목에 번호가 매겨진다',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async saveDraft(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(EditBaselineDraftDto) body: EditBaselineDraftDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BaselineVersionDto> {
    const change = toDraftChange(body)
    await this.writer.saveDraft(subject, code, versionNo, ifMatch, {
      ...change,
      scope: await this.scopes.resolve(change.scope),
    })
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Get(':code/versions/:versionNo/grounds-candidates')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: [ReferenceCandidateDto], description: '승인되고 기준선 범위를 덮는 원칙 (FR-008)' })
  @ApiProblems(401, 404)
  groundsCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidQuery(CandidatesQueryDto) query: CandidatesQueryDto,
  ) {
    return this.candidates.grounds(subject, code, versionNo, query.q)
  }

  @Get(':code/versions/:versionNo/base-candidates')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: [ReferenceCandidateDto], description: '같은 영역 전사 공통 승인 기준선 (FR-010a)' })
  @ApiProblems(401, 404)
  baseCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    return this.candidates.bases(subject, code, versionNo)
  }

  @Get(':code/versions/:versionNo/reviewer-candidates')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: [CandidateDto], description: '작성자·편집자 제외, 범위 부문의 같은 영역 아키텍트' })
  @ApiProblems(401, 404)
  reviewerCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    return this.review.candidates(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/review-request')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: false, description: '버전 ETag' })
  @ApiCreatedResponse({ type: BaselineVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async requestReview(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(RequestReviewDto) body: RequestReviewDto,
  ): Promise<BaselineVersionDto> {
    await this.review.request(subject, code, versionNo, ifMatch, body.reviewerIds)
    return this.views.version(subject, code, versionNo)
  }

  @Delete(':code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiNoContentResponse({ description: '작성 중으로 돌아감' })
  @ApiProblems(401, 403, 404, 409)
  async withdraw(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<void> {
    await this.review.withdraw(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/review-request/reviewers')
  @HttpCode(200)
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: BaselineVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async addReviewers(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(AddReviewersDto) body: AddReviewersDto,
  ): Promise<BaselineVersionDto> {
    await this.review.addReviewers(subject, code, versionNo, body.userIds)
    return this.views.version(subject, code, versionNo)
  }

  @Delete(':code/versions/:versionNo/review-request/reviewers/:userId')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: BaselineVersionDto })
  @ApiProblems(401, 403, 404, 409)
  async removeReviewer(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<BaselineVersionDto> {
    await this.review.removeReviewer(subject, code, versionNo, userId)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/decisions')
  @HttpCode(200)
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiOkResponse({ type: BaselineVersionDto, description: '전원 승인이면 status=approved' })
  @ApiProblems(400, 401, 403, 404, 409)
  async decide(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(DecideDto) body: DecideDto,
  ): Promise<BaselineVersionDto> {
    await this.review.decide(subject, code, versionNo, body)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/revisions')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiCreatedResponse({ type: BaselineVersionDto, description: '새 개정 초안(번호·근거·기반 복사)' })
  @ApiOkResponse({ type: BaselineVersionDto, description: '이미 있는 개정 초안' })
  @ApiProblems(401, 403, 404, 409)
  async revise(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BaselineVersionDto> {
    const { versionNo, created } = await this.writer.revise(subject, code)
    res.status(created ? 201 : 200)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/deprecation-request')
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiCreatedResponse({ description: '폐기 검토 요청' })
  @ApiNoContentResponse({ description: '승인된 적 없는 초안을 바로 폐기' })
  @ApiProblems(400, 401, 403, 404, 409)
  async deprecate(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(BaselineDeprecationDto) body: BaselineDeprecationDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await this.review.requestDeprecation(subject, code, body)
    res.status(result === 'deprecated' ? 204 : 201)
  }

  @Delete(':code/versions/:versionNo/needs-review')
  @HttpCode(204)
  @ApiParam(BASELINE_CODE_PARAM)
  @ApiNoContentResponse({ description: '재검토 완료 — 의견 필수 (FR-016)' })
  @ApiProblems(400, 401, 403, 404)
  async clearNeedsReview(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(ClearNeedsReviewDto) body: ClearNeedsReviewDto,
  ): Promise<void> {
    await this.review.clearNeedsReview(subject, code, versionNo, body.reason)
  }
}
