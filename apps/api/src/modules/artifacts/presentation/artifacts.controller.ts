import { Controller, Get, HttpCode, Inject, Param, ParseIntPipe, Post } from '@nestjs/common'
import { ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ArtifactKernel } from '../application/artifact-kernel.service.js'
import { GetArtifactQuery } from '../application/get-artifact.query.js'
import { GetLinksQuery } from '../application/get-links.query.js'
import { GetVersionQuery } from '../application/get-version.query.js'
import { ListArtifactsQuery } from '../application/list-artifacts.query.js'
import {
  ArtifactDetailDto,
  ArtifactPageDto,
  ArtifactVersionDto,
  DeprecateDto,
  LinksDto,
  ListArtifactsQueryDto,
} from './dto/artifact.dto.js'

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
  ) {}

  @Get()
  @ApiOkResponse({ type: ArtifactPageDto })
  @ApiProblems(400, 401)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListArtifactsQueryDto) query: ListArtifactsQueryDto) {
    return this.listArtifacts.execute(subject, {
      type: query.type,
      divisionCode: query.divisionCode,
      status: query.status,
      needsReview: query.needsReview,
      cursor: query.cursor,
      limit: query.limit ?? 20,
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

  @Get(':code/links')
  @ApiParam(CODE_PARAM)
  @ApiOkResponse({ type: LinksDto, description: '권한 없는 상대는 인용만 보이고 title은 null' })
  @ApiProblems(401, 404)
  links(@CurrentSubject() subject: Subject, @Param('code') code: string): Promise<LinksDto> {
    return this.getLinks.execute(subject, code)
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
