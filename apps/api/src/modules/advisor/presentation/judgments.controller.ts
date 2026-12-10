import { Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Post } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { CompliancePrejudgment } from '../application/compliance-prejudgment.js'
import { DraftScoring } from '../application/draft-scoring.js'
import { RequestAccess } from '../application/request-access.js'
import { CompliancePrejudgmentDto, DraftScoresDto } from './dto/judgment.dto.js'
import { ResponseDraftDto } from './dto/response-draft.dto.js'
import { ResponseDrafter } from '../application/response-drafter.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'

const requestId = uuidOr404('요청 없음')

/** 011 보정 판정 결과: ADR 점검 기준표 점수(US3), 컴플라이언스 사전 판정(US4) */
@ApiTags('advisor')
@Controller('advisor')
export class AdvisorJudgmentsController {
  constructor(
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(DraftScoring) private readonly scoring: DraftScoring,
    @Inject(CompliancePrejudgment) private readonly prejudgment: CompliancePrejudgment,
    @Inject(ResponseDrafter) private readonly responses: ResponseDrafter,
  ) {}

  @Post('principles/:code/versions/:versionNo/response-draft')
  @HttpCode(200)
  @ApiOkResponse({
    type: ResponseDraftDto,
    description:
      '069 요구사항 원칙의 대응 전략 초안을 AI가 쓴다. 저장하지 않는다(사람이 골라 넣는다) — 그 초안을 고칠 수 있는 사람',
  })
  @ApiProblems(400, 401, 403, 404, 409, 429, 503)
  responseDraft(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<ResponseDraftDto> {
    return this.responses.draft(subject, code, versionNo)
  }

  @Get('requests/:id/scores')
  @ApiOkResponse({
    type: DraftScoresDto,
    description: 'ADR 초안 점검의 기준표 점수(011 US3) — 요청을 볼 수 있는 사람. 판정이 없었으면 board=null',
  })
  @ApiProblems(401, 404)
  async scores(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
  ): Promise<DraftScoresDto> {
    await this.access.visible(subject, id)
    return { board: await this.scoring.board(id) }
  }

  @Get('compliance/assessments/:code/versions/:versionNo/prejudgment')
  @ApiOkResponse({
    type: CompliancePrejudgmentDto,
    description: '평가 버전의 마지막 AI 사전 판정(011 US4) — 평가 내용을 볼 수 있는 사람(영업 제외)',
  })
  @ApiProblems(401, 404)
  latest(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<CompliancePrejudgmentDto> {
    return this.prejudgment.latest(subject, code, versionNo)
  }

  @Post('compliance/assessments/:code/versions/:versionNo/prejudgment')
  @HttpCode(200)
  @ApiOkResponse({
    type: CompliancePrejudgmentDto,
    description:
      '자가 점검 답변마다 판정 보기를 고르고 신뢰도를 붙인다(011 US4). 판정은 바꾸지 않는다 — 이 버전을 판정할 수 있는 사람',
  })
  @ApiProblems(400, 401, 403, 404, 503)
  run(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<CompliancePrejudgmentDto> {
    return this.prejudgment.run(subject, code, versionNo)
  }
}
