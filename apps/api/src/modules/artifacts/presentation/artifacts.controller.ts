import { ArtifactSources } from '../application/artifact-sources.js'
import { Controller, Get, Headers, HttpCode, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common'
import { ApiHeader, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ArtifactKernel } from '../application/artifact-kernel.service.js'
import { GetArtifactQuery } from '../application/get-artifact.query.js'
import { GetLinksQuery } from '../application/get-links.query.js'
import { GetVersionQuery } from '../application/get-version.query.js'
import { ListArtifactsQuery } from '../application/list-artifacts.query.js'
import { UpdateMetadataHandler } from '../application/update-metadata.handler.js'
import { normalizeTagName } from '../../taxonomy/index.js'
import {
  ArtifactDetailDto,
  ArtifactPageDto,
  ArtifactSourceResponseDto,
  ArtifactVersionDto,
  DeprecateDto,
  LinksDto,
  ListArtifactsQueryDto,
  UpdateMetadataDto,
} from './dto/artifact.dto.js'
import { DEFAULT_PAGE_LIMIT } from '../../../shared/http/pagination.js'

const CODE_PARAM = {
  name: 'code',
  schema: { type: 'string', pattern: '^(PRN|BSL|ADR|REV|CMP)(-(AA|TA|DA))?-[0-9]{4,}$' },
} as const

@ApiTags('artifacts')
@Controller('artifacts')
export class ArtifactsController {
  constructor(
    @Inject(ListArtifactsQuery) private readonly listArtifacts: ListArtifactsQuery,
    @Inject(GetArtifactQuery) private readonly getArtifact: GetArtifactQuery,
    @Inject(GetVersionQuery) private readonly getVersion: GetVersionQuery,
    @Inject(GetLinksQuery) private readonly getLinks: GetLinksQuery,
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(UpdateMetadataHandler) private readonly updateMetadata: UpdateMetadataHandler,
    @Inject(ArtifactSources) private readonly sources: ArtifactSources,
  ) {}

  @Get()
  @ApiOkResponse({ type: ArtifactPageDto })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListArtifactsQueryDto) query: ListArtifactsQueryDto) {
    return this.listArtifacts.execute(subject, {
      type: query.type,
      architectArea: query.architectArea,
      q: query.q,
      divisionCode: query.divisionCode,
      status: query.status,
      needsReview: query.needsReview,
      termIds: query.termId,
      tags: query.tag?.map(normalizeTagName),
      project: query.project,
      cursor: query.cursor,
      limit: query.limit ?? DEFAULT_PAGE_LIMIT,
    })
  }

  @Get(':code')
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: ArtifactDetailDto })
  @ApiProblems(401, 404)
  detail(@CurrentSubject() subject: Subject, @Param('code') code: string): Promise<ArtifactDetailDto> {
    return this.getArtifact.execute(subject, code)
  }

  @Get(':code/versions/:versionNo')
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: ArtifactVersionDto })
  @ApiProblems(401, 404)
  version(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<ArtifactVersionDto> {
    return this.getVersion.execute(subject, code, versionNo)
  }

  @Get(':code/source')
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: ArtifactSourceResponseDto, description: '복사본의 원본과 변경 여부(053)' })
  @ApiProblems(401, 404)
  async source(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
  ): Promise<ArtifactSourceResponseDto> {
    return { source: await this.sources.of(subject, code) }
  }

  @Post(':code/source-ack')
  @HttpCode(200)
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({
    type: ArtifactSourceResponseDto,
    description: '원본 변경 확인함(053) — 복사본 담당자·관리자',
  })
  @ApiProblems(401, 403, 404)
  async sourceAck(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
  ): Promise<ArtifactSourceResponseDto> {
    await this.sources.ack(subject, code)
    return { source: await this.sources.of(subject, code) }
  }

  @Get(':code/links')
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: LinksDto, description: '권한 없는 상대는 인용만 보이고 title은 null' })
  @ApiProblems(401, 404)
  links(@CurrentSubject() subject: Subject, @Param('code') code: string): Promise<LinksDto> {
    return this.getLinks.execute(subject, code)
  }

  @Patch(':code/metadata')
  @ApiParam(CODE_PARAM)
  @ApiHeader({ name: 'If-Match', required: true, description: '산출물 ETag' })
  @ApiOkResponse({
    type: ArtifactDetailDto,
    description: '태그·분류 변경. 버전은 그대로이고 감사에 전·후가 남는다',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async metadata(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(UpdateMetadataDto) body: UpdateMetadataDto,
  ): Promise<ArtifactDetailDto> {
    await this.updateMetadata.execute(subject, code, ifMatch, body)
    return this.getArtifact.execute(subject, code)
  }

  @Post(':code/deprecate')
  @HttpCode(200)
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: ArtifactDetailDto })
  @ApiProblems(400, 401, 403, 404, 409)
  async deprecate(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @ValidBody(DeprecateDto) body: DeprecateDto,
  ): Promise<ArtifactDetailDto> {
    await this.kernel.deprecate(subject, code, body.reason)
    return this.getArtifact.execute(subject, code)
  }
}
