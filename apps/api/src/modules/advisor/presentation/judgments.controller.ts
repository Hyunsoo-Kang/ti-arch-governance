import { Controller, Get, HttpCode, Inject, Param, ParseIntPipe, ParseUUIDPipe, Post } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { CompliancePrejudgment } from '../application/compliance-prejudgment.js'
import { DraftScoring } from '../application/draft-scoring.js'
import { RequestQueries } from '../application/request.queries.js'
import { CompliancePrejudgmentDto, DraftScoresDto } from './dto/judgment.dto.js'

const requestId = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '요청 없음') })

/** 011 보정 판정 결과: ADR 점검 기준표 점수(US3), 컴플라이언스 사전 판정(US4) */
@ApiTags('advisor')
@Controller('advisor')
export class AdvisorJudgmentsController {
  constructor(
    @Inject(RequestQueries) private readonly queries: RequestQueries,
    @Inject(DraftScoring) private readonly scoring: DraftScoring,
    @Inject(CompliancePrejudgment) private readonly prejudgment: CompliancePrejudgment,
  ) {}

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
    await this.queries.visible(subject, id)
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
