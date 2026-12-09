import { Controller, Get, HttpCode, Inject, Param, Post, Res } from '@nestjs/common'
import { ApiAcceptedResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ProposalQueries } from '../application/proposal.queries.js'
import { ExportQueryDto, ProposalViewDto, RewriteSectionDto, RewriteStartedDto } from './dto/proposal.dto.js'

const requestId = uuidOr404('요청 없음')

/** 054 기술 아키텍처 제안 초안 */
@ApiTags('advisor')
@Controller('advisor/requests')
export class ProposalController {
  constructor(@Inject(ProposalQueries) private readonly proposals: ProposalQueries) {}

  @Get(':id/proposal')
  @ApiOkResponse({ type: ProposalViewDto, description: '제안 초안: 골격·장·추적표·점검 지적' })
  @ApiProblems(401, 404)
  view(@CurrentSubject() subject: Subject, @Param('id', requestId) id: string): Promise<ProposalViewDto> {
    return this.proposals.view(subject, id)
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
    const file = await this.proposals.export(subject, id, query.format, query.section)
    res.setHeader('Content-Type', file.contentType)
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    )
    res.setHeader('Cache-Control', 'no-store')
    res.send(file.body)
  }
}
