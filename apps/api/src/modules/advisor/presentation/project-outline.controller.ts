import { Controller, Delete, Get, Headers, HttpCode, Inject, Param, Post, Put, Res } from '@nestjs/common'
import {
  ApiAcceptedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { OutlineContents } from '../application/outline-contents.js'
import { ProjectOutlines } from '../application/project-outlines.js'
import {
  OutlineContentDto,
  ProjectOutlineDto,
  SaveOutlineContentDto,
  StartedOutlineContentDto,
  StartOutlineContentDto,
  SavedOutlineDto,
  SaveOutlineDto,
  StartedOutlineDraftDto,
  StartOutlineDraftDto,
} from './dto/project-outline.dto.js'

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const projectId = uuidOr404('프로젝트 없음')
const draftId = uuidOr404('초안 없음')

/** 072 프로젝트 제안서 목차 */
@ApiTags('projects')
@Controller('projects/:id/outline')
export class ProjectOutlineController {
  constructor(
    @Inject(ProjectOutlines) private readonly outlines: ProjectOutlines,
    @Inject(OutlineContents) private readonly contents: OutlineContents,
  ) {}

  @Get()
  @ApiOkResponse({
    type: ProjectOutlineDto,
    description: '제안서 목차, 이 프로젝트 원칙, AI 초안. 프로젝트를 볼 수 있는 사람',
  })
  @ApiProblems(401, 404)
  view(@CurrentSubject() subject: Subject, @Param('id', projectId) id: string): Promise<ProjectOutlineDto> {
    return this.outlines.view(subject, id)
  }

  @Put()
  @ApiHeader({ name: 'If-Match', required: true, description: '목차 etag(처음이면 "0")' })
  @ApiOkResponse({
    type: SavedOutlineDto,
    description: '목차를 통째로 저장 — 관리자·부문 아키텍트·리드·PM·그 부문 영업',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  save(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(SaveOutlineDto) body: SaveOutlineDto,
  ): Promise<SavedOutlineDto> {
    return this.outlines.save(subject, id, ifMatch, body)
  }

  @Post('draft')
  @HttpCode(202)
  @ApiAcceptedResponse({
    type: StartedOutlineDraftDto,
    description: 'AI가 목차 초안을 쓰기 시작한다. 저장된 목차는 바뀌지 않는다 — 결과는 GET의 draft로 읽는다',
  })
  @ApiProblems(400, 401, 403, 404, 409, 429, 503)
  startDraft(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @ValidBody(StartOutlineDraftDto) body: StartOutlineDraftDto,
  ): Promise<StartedOutlineDraftDto> {
    return this.outlines.startDraft(subject, id, body)
  }

  @Delete('draft/:draftId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'AI 초안을 버린다' })
  @ApiProblems(401, 403, 404)
  discardDraft(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('draftId', draftId) draft: string,
  ): Promise<void> {
    return this.outlines.discardDraft(subject, id, draft)
  }

  @Post('contents/draft')
  @HttpCode(202)
  @ApiAcceptedResponse({
    type: StartedOutlineContentDto,
    description: 'AI가 고른 줄의 캐치프레이즈와 장표를 쓴다. 있던 내용은 되돌릴 수 있게 남긴다',
  })
  @ApiProblems(400, 401, 403, 404, 409, 429, 503)
  startContents(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @ValidBody(StartOutlineContentDto) body: StartOutlineContentDto,
  ): Promise<StartedOutlineContentDto> {
    return this.contents.start(subject, id, body)
  }

  @Put('contents/:rowId')
  @ApiHeader({ name: 'If-Match', required: true, description: '그 줄 내용의 etag(처음이면 "0")' })
  @ApiOkResponse({ type: OutlineContentDto })
  @ApiProblems(400, 401, 403, 404, 409)
  saveContent(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('rowId') rowId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(SaveOutlineContentDto) body: SaveOutlineContentDto,
  ): Promise<OutlineContentDto> {
    return this.contents.save(subject, id, rowId, ifMatch, body)
  }

  @Post('contents/:rowId/undo')
  @HttpCode(200)
  @ApiOkResponse({ type: OutlineContentDto, description: 'AI가 다시 쓰기 전 내용과 맞바꾼다' })
  @ApiProblems(401, 403, 404, 409)
  undoContent(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('rowId') rowId: string,
  ): Promise<OutlineContentDto> {
    return this.contents.undo(subject, id, rowId)
  }

  @Get('export')
  @ApiProduces(XLSX)
  @ApiOkResponse({
    description: '저장된 목차의 조견표(요구사항 ↔ 제안서 장·절)와 목차 시트',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiProblems(401, 404, 409)
  async export(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.outlines.export(subject, id)
    res.setHeader('Content-Type', XLSX)
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    )
    res.setHeader('Cache-Control', 'no-store')
    res.send(Buffer.from(file.body))
  }
}
