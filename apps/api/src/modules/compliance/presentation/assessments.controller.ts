import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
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
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { AssessmentQueries } from '../application/assessment-queries.js'
import { AssessmentViews } from '../application/assessment-views.js'
import { AssessmentWriter, type JudgmentInput } from '../application/assessment-writer.js'
import { CampaignsService } from '../application/campaigns.service.js'
import { ComplianceReview } from '../application/compliance-profile.js'
import { EvidenceCandidates } from '../application/evidence.js'
import type { CitationRef } from '../domain/cmp-body.js'
import {
  AssessmentCompareDto,
  AssessmentDetailDto,
  AssessmentPageDto,
  CmpCompareQueryDto,
  ExportQueryDto,
  ExportStampDto,
  ListAssessmentsQueryDto,
  AssessmentReadinessDto,
  AssessmentVersionDto,
  AssigneesDto,
  CitationRefDto,
  CmpDecideDto,
  CmpReplaceReviewerDto,
  CmpRequestStagesDto,
  CmpStageCandidatesDto,
  CreateAdhocDto,
  CreatedAssessmentDto,
  EvidenceCandidatesDto,
  EvidenceQueryDto,
  ReasonInputDto,
  ReturnSelfCheckDto,
  ReviewCompletionInputDto,
  RevisedDto,
  SaveJudgmentDto,
  SaveSelfCheckDto,
  type TechnologyChangeDto,
} from './dto/compliance.dto.js'

export const CMP_CODE = { name: 'code', schema: { type: 'string', pattern: '^CMP-[0-9]{4,}$' } } as const

const refs = (list: readonly CitationRefDto[] | undefined): CitationRef[] =>
  (list ?? []).map((c) => ({
    code: c.code,
    versionNo: c.versionNo,
    target: c.target,
    ...(c.no !== undefined ? { no: c.no } : {}),
  }))

const techChange = (t: TechnologyChangeDto | undefined) =>
  t
    ? {
        add: t.add ?? [],
        remove: (t.remove ?? []).map((r) => ({ technologyId: r.technologyId, reason: r.reason })),
      }
    : undefined

/** 평가(US1·US2·US3·US4·US5·US8): 만들기·자가 점검·판정·증빙·결재·재평가·폐기 */
@ApiTags('compliance-assessments')
@Controller('compliance/assessments')
export class ComplianceAssessmentsController {
  constructor(
    @Inject(AssessmentWriter) private readonly writer: AssessmentWriter,
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(CampaignsService) private readonly campaigns: CampaignsService,
    @Inject(ComplianceReview) private readonly review: ComplianceReview,
    @Inject(EvidenceCandidates) private readonly evidence: EvidenceCandidates,
    @Inject(AssessmentQueries) private readonly queries: AssessmentQueries,
  ) {}

  @Get()
  @ApiOkResponse({ type: AssessmentPageDto, description: '평가 목록(영업은 결재 요청 이후 진행 모양만)' })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ListAssessmentsQueryDto) query: ListAssessmentsQueryDto,
  ) {
    return this.queries.search(subject, {
      campaignId: query.campaignId,
      division: query.division,
      systemId: query.systemId,
      stage: query.stage,
      grade: query.grade,
      needsReview: query.needsReview,
      openActions: query.openActions,
      overdue: query.overdue,
      overdueActions: query.overdueActions,
      from: query.from,
      to: query.to,
      groundCode: query.groundCode,
      groundItemNo: query.groundItemNo,
      q: query.q,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Post()
  @ApiCreatedResponse({ type: CreatedAssessmentDto, description: '수시 평가 만들기 — 시스템 부문 아키텍트' })
  @ApiProblems(400, 401, 403, 404)
  createAdhoc(@CurrentSubject() subject: Subject, @ValidBody(CreateAdhocDto) body: CreateAdhocDto) {
    return this.campaigns.createAdhoc(subject, body)
  }

  @Get(':code')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({
    type: AssessmentDetailDto,
    description: '상세(영업은 kind = progress, 결재 요청 전이면 404)',
  })
  @ApiProblems(401, 404)
  detail(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.views.detail(subject, code)
  }

  @Patch(':code/assignees')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '평가 담당·자가 점검 담당 변경' })
  @ApiProblems(400, 401, 403, 404)
  async reassign(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(AssigneesDto) body: AssigneesDto,
  ) {
    await this.writer.reassign(subject, code, body)
  }

  @Get(':code/versions/:versionNo')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: AssessmentVersionDto, description: '버전 하나' })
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

  @Patch(':code/versions/:versionNo/self-check')
  @ApiParam(CMP_CODE)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({ type: AssessmentVersionDto, description: '자가 점검 저장(자동 저장)' })
  @ApiProblems(400, 401, 403, 404, 409)
  async saveSelfCheck(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(SaveSelfCheckDto) body: SaveSelfCheckDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.writer.saveSelfCheck(subject, code, versionNo, ifMatch, {
      items: body.items?.map((i) => ({
        key: i.key,
        self: {
          answer: i.self.answer,
          note: i.self.note,
          links: (i.self.links ?? []).map((l) => ({ name: l.name, url: l.url })),
          citations: refs(i.self.citations),
        },
      })),
      technologies: techChange(body.technologies),
    })
    const view = await this.views.versionView(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Post(':code/versions/:versionNo/self-check/submission')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '자가 점검 제출 — 응답 잠금, 평가 담당에게 할 일' })
  @ApiProblems(401, 403, 404, 409, 422)
  async submit(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    await this.writer.submitSelfCheck(subject, code, versionNo)
  }

  @Post(':code/versions/:versionNo/self-check/return')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '자가 점검 보완 요청' })
  @ApiProblems(400, 401, 403, 404, 409)
  async returnSelfCheck(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(ReturnSelfCheckDto) body: ReturnSelfCheckDto,
  ) {
    await this.writer.returnSelfCheck(subject, code, versionNo, body.reason)
  }

  @Patch(':code/versions/:versionNo/judgment')
  @ApiParam(CMP_CODE)
  @ApiHeader({ name: 'If-Match', required: true, description: '버전 ETag' })
  @ApiOkResponse({ type: AssessmentVersionDto, description: '판정 저장(자동 저장)' })
  @ApiProblems(400, 401, 403, 404, 409)
  async saveJudgment(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(SaveJudgmentDto) body: SaveJudgmentDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.writer.saveJudgment(subject, code, versionNo, ifMatch, {
      items: body.items?.map((i): JudgmentInput => ({
        key: i.key,
        ...(i.judgment
          ? {
              judgment: {
                value: i.judgment.value,
                note: i.judgment.note,
                citations: refs(i.judgment.citations),
              },
            }
          : {}),
        ...(i.exception === null
          ? { exception: null }
          : i.exception
            ? {
                exception:
                  i.exception.kind === 'adr'
                    ? {
                        kind: 'adr' as const,
                        adr: refs(i.exception.adr ? [i.exception.adr] : [])[0] ?? invalidAdr(),
                      }
                    : {
                        kind: 'own' as const,
                        reason: i.exception.reason ?? '',
                        expiresOn: i.exception.expiresOn ?? '',
                      },
              }
            : {}),
      })),
      technologies: techChange(body.technologies),
    })
    const view = await this.views.versionView(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }

  @Get(':code/versions/:versionNo/evidence-candidates')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: [EvidenceCandidatesDto], description: '항목별 참고 증빙(볼 수 있는 리뷰·ADR만)' })
  @ApiProblems(401, 404)
  evidenceCandidates(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidQuery(EvidenceQueryDto) query: EvidenceQueryDto,
  ) {
    return this.evidence.candidates(subject, code, versionNo, query.key)
  }

  @Get(':code/readiness')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: AssessmentReadinessDto, description: '사전 검사·점수 미리보기·예외 결재자 요건' })
  @ApiProblems(401, 404)
  readiness(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.review.readinessOf(subject, code)
  }

  @Get(':code/versions/:versionNo/stage-candidates')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: [CmpStageCandidatesDto], description: '단계별 결재자 후보' })
  @ApiProblems(401, 404, 409)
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

  @Post(':code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiHeader({ name: 'If-Match', required: false, description: '버전 ETag' })
  @ApiNoContentResponse({ description: '결재 요청 — 1단계 결재자에게 할 일' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async request(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(CmpRequestStagesDto) body: CmpRequestStagesDto,
  ) {
    await this.review.request(subject, code, versionNo, ifMatch, body.stages)
  }

  @Delete(':code/versions/:versionNo/review-request')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '결재 요청 철회' })
  @ApiProblems(401, 403, 404, 409)
  async withdraw(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ) {
    await this.review.withdraw(subject, code, versionNo)
  }

  @Put(':code/versions/:versionNo/stages/:order/reviewer')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '단계 결재자 재지정' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async replaceReviewer(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @Param('order', ParseIntPipe) order: number,
    @ValidBody(CmpReplaceReviewerDto) body: CmpReplaceReviewerDto,
  ) {
    await this.review.replaceStageReviewer(subject, code, versionNo, order, body.userId)
  }

  @Post(':code/versions/:versionNo/decisions')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '현재 단계 결재 — 마지막 단계 승인 시 재검사 후 approved·waived' })
  @ApiProblems(400, 401, 403, 404, 409, 422)
  async decide(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(CmpDecideDto) body: CmpDecideDto,
  ) {
    await this.review.decide(subject, code, versionNo, {
      decision: body.decision,
      comment: body.comment,
      acknowledgeUnresolved: body.acknowledgeUnresolved,
    })
  }

  @Get(':code/compare')
  @ApiParam(CMP_CODE)
  @ApiOkResponse({ type: AssessmentCompareDto, description: '버전 비교 또는 같은 시스템 다른 평가와 비교' })
  @ApiProblems(400, 401, 404)
  compare(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidQuery(CmpCompareQueryDto) query: CmpCompareQueryDto,
  ) {
    return this.queries.compare(subject, code, query)
  }

  @Post(':code/export')
  @ApiParam(CMP_CODE)
  @ApiCreatedResponse({ type: ExportStampDto, description: '인쇄용 반출 기록 — 아키텍트·관리자' })
  @ApiProblems(401, 403, 404)
  export(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidQuery(ExportQueryDto) query: ExportQueryDto,
  ) {
    return this.queries.export(subject, code, query.versionNo)
  }

  @Post(':code/revision')
  @ApiParam(CMP_CODE)
  @ApiCreatedResponse({ type: RevisedDto, description: '재평가 — 새 버전 초안' })
  @ApiProblems(401, 403, 404, 409)
  revise(@CurrentSubject() subject: Subject, @Param('code') code: string) {
    return this.writer.revise(subject, code)
  }

  @Post(':code/discard')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '미승인 평가 폐기' })
  @ApiProblems(400, 401, 403, 404, 409)
  async discard(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReasonInputDto) body: ReasonInputDto,
  ) {
    await this.writer.discard(subject, code, body.reason)
  }

  @Post(':code/review-completion')
  @HttpCode(204)
  @ApiParam(CMP_CODE)
  @ApiNoContentResponse({ description: '재검토 완료' })
  @ApiProblems(400, 401, 403, 404)
  async reviewCompletion(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(ReviewCompletionInputDto) body: ReviewCompletionInputDto,
  ) {
    await this.review.clearNeedsReview(subject, code, body.versionNo, body.comment)
  }
}

function invalidAdr(): never {
  throw new DomainError('validation', 'ADR 예외에는 ADR 인용이 필요합니다', {
    errors: [{ field: 'exception.adr', message: 'ADR 예외에는 ADR 인용이 필요합니다' }],
  })
}
