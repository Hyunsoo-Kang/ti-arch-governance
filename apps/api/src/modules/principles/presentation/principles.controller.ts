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
import { normalizeTagName } from '../../taxonomy/index.js'
import { PrincipleQueries } from '../application/principle-queries.js'
import { PrincipleReview } from '../application/principle-review.js'
import { PrincipleViews } from '../application/principle-views.js'
import { type PrincipleBodyFields, PrincipleWriter } from '../application/principle-writer.js'
import type { PrincipleScope } from '../domain/principle-body.js'
import {
  AddReviewersDto,
  CandidateDto,
  DeprecationRequestDto,
  DecideDto,
  RequestReviewDto,
  CreatedPrincipleDto,
  CreatePrincipleDto,
  EditPrincipleDraftDto,
  ListPrinciplesQueryDto,
  PrincipleDetailDto,
  PrinciplePageDto,
  type PrincipleScopeDto,
  PrincipleVersionDto,
  CopyPrincipleDto,
} from './dto/principle.dto.js'
import { pageOf } from '../../../shared/http/pagination.js'

export const PRINCIPLE_CODE_PARAM = {
  name: 'code',
  schema: { type: 'string', pattern: '^PRN-(AA|TA|DA)-[0-9]{4,}$' },
} as const

const toScope = (scope: PrincipleScopeDto): PrincipleScope =>
  (scope.kind === 'common'
    ? { kind: 'common' }
    : scope.kind === 'clients'
      ? { kind: 'clients', ids: scope.ids ?? [], codes: [] }
      : { kind: 'divisions', codes: scope.codes ?? [] }) as PrincipleScope

/** 본문 칸만 옮긴다. 판에 맞는지는 작성기가 버전의 판을 보고 가린다 */
const bodyFields = (body: CreatePrincipleDto | EditPrincipleDraftDto): PrincipleBodyFields => ({
  statement: body.statement,
  rationale: body.rationale,
  implications: body.implications,
  problem: body.problem,
  benefits: body.benefits,
  dos: body.dos,
  donts: body.donts,
  checks: body.checks,
  exceptions: body.exceptions,
  impacts: body.impacts,
  response: body.response,
})

@ApiTags('principles')
@Controller('principles')
export class PrinciplesController {
  constructor(
    @Inject(PrincipleWriter) private readonly writer: PrincipleWriter,
    @Inject(ScopeResolver) private readonly scopes: ScopeResolver,
    @Inject(PrincipleViews) private readonly views: PrincipleViews,
    @Inject(PrincipleReview) private readonly review: PrincipleReview,
    @Inject(PrincipleQueries) private readonly queries: PrincipleQueries,
  ) {}

  @Get()
  @ApiOkResponse({ type: PrinciplePageDto })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ListPrinciplesQueryDto) query: ListPrinciplesQueryDto,
  ): Promise<PrinciplePageDto> {
    return this.queries.search(subject, {
      area: query.area,
      status: query.status,
      division: query.division,
      clientId: query.clientId,
      project: query.project,
      termIds: query.termId,
      tags: query.tag?.map(normalizeTagName),
      q: query.q,
      includeDeprecated: query.includeDeprecated,
      ...pageOf(query),
    })
  }

  @Get(':code')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: PrincipleDetailDto })
  @ApiProblems(401, 404)
  async detail(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PrincipleDetailDto> {
    const view = await this.queries.detail(subject, code)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Post(':code/copies')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiCreatedResponse({
    type: CreatedPrincipleDto,
    description: '승인본 내용으로 새 초안(053). 출처가 남는다',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async copy(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(CopyPrincipleDto) body: CopyPrincipleDto,
  ): Promise<CreatedPrincipleDto> {
    return this.writer.copy(subject, code, await this.scopes.resolve(toScope(body.scope)))
  }

  @Post()
  @ApiCreatedResponse({ type: CreatedPrincipleDto })
  @ApiProblems(400, 401, 403)
  async create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreatePrincipleDto) body: CreatePrincipleDto,
  ): Promise<CreatedPrincipleDto> {
    return this.writer.create(subject, {
      area: body.area,
      name: body.name,
      ...bodyFields(body),
      scope: await this.scopes.resolve(toScope(body.scope)),
      relatedCitations: body.relatedCitations,
      termIds: body.termIds,
      tags: body.tags?.map(normalizeTagName),
      projectCode: body.projectCode,
    })
  }

  @Get(':code/versions/:versionNo')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: PrincipleVersionDto })
  @ApiProblems(401, 404)
  async version(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PrincipleVersionDto> {
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Patch(':code/versions/:versionNo')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({ type: PrincipleVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async saveDraft(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(EditPrincipleDraftDto) body: EditPrincipleDraftDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PrincipleVersionDto> {
    await this.writer.saveDraft(subject, code, versionNo, ifMatch, {
      name: body.name,
      ...bodyFields(body),
      scope: body.scope ? await this.scopes.resolve(toScope(body.scope)) : undefined,
      relatedCitations: body.relatedCitations,
    })
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Get(':code/versions/:versionNo/reviewer-candidates')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: [CandidateDto], description: '작성자·편집자 제외, 범위 부문의 같은 영역 아키텍트' })
  @ApiProblems(401, 404)
  candidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<CandidateDto[]> {
    return this.review.candidates(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/review-request')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: false, description: '버전 ETag' })
  @ApiCreatedResponse({ type: PrincipleVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async requestReview(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(RequestReviewDto) body: RequestReviewDto,
  ): Promise<PrincipleVersionDto> {
    await this.review.request(subject, code, versionNo, ifMatch, body.reviewerIds)
    return this.views.version(subject, code, versionNo)
  }

  @Delete(':code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(PRINCIPLE_CODE_PARAM)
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
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: PrincipleVersionDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async addReviewers(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(AddReviewersDto) body: AddReviewersDto,
  ): Promise<PrincipleVersionDto> {
    await this.review.addReviewers(subject, code, versionNo, body.userIds)
    return this.views.version(subject, code, versionNo)
  }

  @Delete(':code/versions/:versionNo/review-request/reviewers/:userId')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: PrincipleVersionDto })
  @ApiProblems(401, 403, 404, 409)
  async removeReviewer(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<PrincipleVersionDto> {
    await this.review.removeReviewer(subject, code, versionNo, userId)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/decisions')
  @HttpCode(200)
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiOkResponse({ type: PrincipleVersionDto, description: '전원 승인이면 status=approved' })
  @ApiProblems(400, 401, 403, 404, 409)
  async decide(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(DecideDto) body: DecideDto,
  ): Promise<PrincipleVersionDto> {
    await this.review.decide(subject, code, versionNo, body)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/revisions')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiCreatedResponse({ type: PrincipleVersionDto, description: '새 개정 초안' })
  @ApiOkResponse({ type: PrincipleVersionDto, description: '이미 있는 개정 초안' })
  @ApiProblems(401, 403, 404, 409)
  async revise(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PrincipleVersionDto> {
    const { versionNo, created } = await this.writer.revise(subject, code)
    res.status(created ? 201 : 200)
    return this.views.version(subject, code, versionNo)
  }

  @Post(':code/deprecation-request')
  @ApiParam(PRINCIPLE_CODE_PARAM)
  @ApiCreatedResponse({ description: '폐기 검토 요청' })
  @ApiNoContentResponse({ description: '승인된 적 없는 초안을 바로 폐기' })
  @ApiProblems(400, 401, 403, 404, 409)
  async deprecate(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(DeprecationRequestDto) body: DeprecationRequestDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await this.review.requestDeprecation(subject, code, body)
    res.status(result === 'deprecated' ? 204 : 201)
  }
}
