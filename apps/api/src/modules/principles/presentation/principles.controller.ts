import { Controller, Get, Headers, Inject, Param, ParseIntPipe, Patch, Post, Res } from '@nestjs/common'
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { normalizeTagName } from '../../taxonomy/index.js'
import { PrincipleViews } from '../application/principle-views.js'
import { PrincipleWriter } from '../application/principle-writer.js'
import type { PrincipleScope } from '../domain/principle-body.js'
import {
  CreatedPrincipleDto,
  CreatePrincipleDto,
  EditPrincipleDraftDto,
  type PrincipleScopeDto,
  PrincipleVersionDto,
} from './dto/principle.dto.js'

export const PRINCIPLE_CODE_PARAM = {
  name: 'code',
  schema: { type: 'string', pattern: '^PRN-(AA|TA|DA)-[0-9]{4,}$' },
} as const

const toScope = (scope: PrincipleScopeDto): PrincipleScope =>
  (scope.kind === 'common'
    ? { kind: 'common' }
    : { kind: 'divisions', codes: scope.codes ?? [] }) as PrincipleScope

@ApiTags('principles')
@Controller('principles')
export class PrinciplesController {
  constructor(
    @Inject(PrincipleWriter) private readonly writer: PrincipleWriter,
    @Inject(PrincipleViews) private readonly views: PrincipleViews,
  ) {}

  @Post()
  @ApiCreatedResponse({ type: CreatedPrincipleDto })
  @ApiProblems(400, 401, 403)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreatePrincipleDto) body: CreatePrincipleDto,
  ): Promise<CreatedPrincipleDto> {
    return this.writer.create(subject, {
      area: body.area,
      name: body.name,
      statement: body.statement ?? '',
      rationale: body.rationale ?? '',
      implications: body.implications ?? '',
      scope: toScope(body.scope),
      relatedCitations: body.relatedCitations,
      termIds: body.termIds,
      tags: body.tags?.map(normalizeTagName),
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
      statement: body.statement,
      rationale: body.rationale,
      implications: body.implications,
      scope: body.scope ? toScope(body.scope) : undefined,
      relatedCitations: body.relatedCitations,
    })
    const view = await this.views.version(subject, code, versionNo)
    res.setHeader('ETag', view.etag)
    return view
  }
}
