import { Controller, Get, HttpCode, Inject, Param, Post, Put, Res } from '@nestjs/common'
import { ApiAcceptedResponse, ApiCreatedResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ProposalAdrService } from '../application/proposal-adr.service.js'
import { ProposalFollowupQueries } from '../application/proposal-followup.queries.js'
import { ProposalQueries } from '../application/proposal.queries.js'
import {
  ProposalApplyFollowupDto,
  ProposalApplyPreviewDto,
  ProposalApplyStartedDto,
  ProposalCompareQueryDto,
  ProposalCreateReleaseDto,
  ProposalFollowupSuggestionsDto,
  ProposalComparisonDto,
  ProposalItemDto,
  ProposalReleaseDto,
  ProposalSuggestFollowupDto,
  ProposalUpdateItemDto,
} from './dto/proposal-followup.dto.js'
import {
  CreatedAdrDraftDto,
  ProposalAdrDraftDto,
  ProposalAdrPreviewDto,
  ProposalAdrPreviewQueryDto,
} from './dto/adr-application.dto.js'
import {
  ExportQueryDto,
  ProposalViewDto,
  ProposalViewQueryDto,
  RewriteSectionDto,
  RewriteStartedDto,
} from './dto/proposal.dto.js'

const requestId = uuidOr404('요청 없음')
/** 결정 키(D-n)가 아니면 404 */
const decisionKey = (key: string): string => {
  if (!/^D-\d{1,2}$/.test(key)) throw new DomainError('not-found', `결정 ${key.slice(0, 10)} 없음`)
  return key
}

/** 054 기술 아키텍처 제안 초안 */
@ApiTags('advisor')
@Controller('advisor/requests')
export class ProposalController {
  constructor(
    @Inject(ProposalQueries) private readonly proposals: ProposalQueries,
    @Inject(ProposalFollowupQueries) private readonly followups: ProposalFollowupQueries,
    @Inject(ProposalAdrService) private readonly adrs: ProposalAdrService,
  ) {}

  @Get(':id/proposal/decisions/:key/adr-draft-preview')
  @ApiOkResponse({
    type: ProposalAdrPreviewDto,
    description: '060 확정판 핵심 결정 → ADR 초안 미리보기. 아무것도 만들지 않음',
  })
  @ApiProblems(400, 401, 403, 404)
  adrPreview(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @Param('key') key: string,
    @ValidQuery(ProposalAdrPreviewQueryDto) query: ProposalAdrPreviewQueryDto,
  ): Promise<ProposalAdrPreviewDto> {
    return this.adrs.preview(subject, id, decisionKey(key), query.release)
  }

  @Post(':id/proposal/decisions/:key/adr-draft')
  @ApiCreatedResponse({ type: CreatedAdrDraftDto, description: '060 확인한 미리보기로 ADR 초안 만들기' })
  @ApiProblems(400, 401, 403, 404)
  createAdr(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @Param('key') key: string,
    @ValidBody(ProposalAdrDraftDto) body: ProposalAdrDraftDto,
  ): Promise<CreatedAdrDraftDto> {
    return this.adrs.create(subject, id, decisionKey(key), body)
  }

  @Get(':id/proposal')
  @ApiOkResponse({
    type: ProposalViewDto,
    description: '제안 초안: 골격·장·추적표·점검 지적·가정/질문 상태·확정판. release면 그 확정판',
  })
  @ApiProblems(400, 401, 404)
  view(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidQuery(ProposalViewQueryDto) query: ProposalViewQueryDto,
  ): Promise<ProposalViewDto> {
    return this.proposals.view(subject, id, query.release)
  }

  @Put(':id/proposal/items/:key')
  @ApiOkResponse({ type: ProposalItemDto, description: '056 가정·질문 상태 바꾸기(반영은 따로)' })
  @ApiProblems(400, 401, 403, 404, 409)
  updateItem(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @Param('key') key: string,
    @ValidBody(ProposalUpdateItemDto) body: ProposalUpdateItemDto,
  ): Promise<ProposalItemDto> {
    return this.followups.updateItem(subject, id, key.slice(0, 10), body)
  }

  @Get(':id/proposal/apply-preview')
  @ApiOkResponse({ type: ProposalApplyPreviewDto, description: '056 반영 대기 항목과 영향 장' })
  @ApiProblems(401, 404, 409)
  applyPreview(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
  ): Promise<ProposalApplyPreviewDto> {
    return this.followups.applyPreview(subject, id)
  }

  @Post(':id/proposal/apply')
  @HttpCode(202)
  @ApiAcceptedResponse({
    type: ProposalApplyStartedDto,
    description: '056 변경 반영(고른 장을 새 판으로, 비동기)',
  })
  @ApiProblems(400, 401, 403, 404, 409, 503)
  apply(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(ProposalApplyFollowupDto) body: ProposalApplyFollowupDto,
  ): Promise<ProposalApplyStartedDto> {
    return this.followups.apply(subject, id, body)
  }

  @Post(':id/proposal/suggest')
  @HttpCode(200)
  @ApiOkResponse({
    type: ProposalFollowupSuggestionsDto,
    description: '056 회의록에서 답 후보 찾기(저장하지 않음)',
  })
  @ApiProblems(400, 401, 403, 404, 409, 429, 503)
  suggest(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(ProposalSuggestFollowupDto) body: ProposalSuggestFollowupDto,
  ): Promise<ProposalFollowupSuggestionsDto> {
    return this.followups.suggest(subject, id, body.document)
  }

  @Post(':id/proposal/releases')
  @ApiCreatedResponse({
    type: ProposalReleaseDto,
    description: '056 확정판 만들기. 경고가 있으면 409(warnings)',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  release(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidBody(ProposalCreateReleaseDto) body: ProposalCreateReleaseDto,
  ): Promise<ProposalReleaseDto> {
    return this.followups.release(subject, id, body)
  }

  @Get(':id/proposal/releases')
  @ApiOkResponse({ type: [ProposalReleaseDto], description: '056 확정판 목록(최신 먼저)' })
  @ApiProblems(401, 404)
  releases(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
  ): Promise<ProposalReleaseDto[]> {
    return this.followups.releases(subject, id)
  }

  @Get(':id/proposal/compare')
  @ApiOkResponse({ type: ProposalComparisonDto, description: '056 확정판 비교(to 없으면 지금 초안)' })
  @ApiProblems(400, 401, 404, 409)
  compare(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidQuery(ProposalCompareQueryDto) query: ProposalCompareQueryDto,
  ): Promise<ProposalComparisonDto> {
    return this.followups.compare(subject, id, query.from, query.to ?? null)
  }

  @Post(':id/proposal/sections/:key/rewrite')
  @HttpCode(202)
  @ApiAcceptedResponse({ type: RewriteStartedDto, description: '장 하나 다시 쓰기(새 판, 비동기)' })
  @ApiProblems(400, 401, 403, 404, 409, 503)
  rewrite(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @Param('key') key: string,
    @ValidBody(RewriteSectionDto) body: RewriteSectionDto,
  ): Promise<RewriteStartedDto> {
    return this.proposals.rewrite(subject, id, key.slice(0, 40), body.instruction)
  }

  @Get(':id/proposal/export')
  @ApiProduces('text/markdown', 'text/csv')
  @ApiOkResponse({
    description: '마크다운(장 전체 또는 하나) 또는 요구사항 추적표 CSV',
    schema: { type: 'string' },
  })
  @ApiProblems(400, 401, 404, 409)
  async export(
    @CurrentSubject() subject: Subject,
    @Param('id', requestId) id: string,
    @ValidQuery(ExportQueryDto) query: ExportQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.proposals.export(subject, id, query.format, query.section, query.release)
    res.setHeader('Content-Type', file.contentType)
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    )
    res.setHeader('Cache-Control', 'no-store')
    res.send(file.body)
  }
}
