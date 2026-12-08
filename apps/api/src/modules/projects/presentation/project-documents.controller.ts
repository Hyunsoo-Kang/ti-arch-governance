import { Controller, Delete, Get, HttpCode, Inject, Param, Post, Res } from '@nestjs/common'
import {
  ApiCreatedResponse,
  ApiFoundResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { ProjectDocuments } from '../application/project-documents.js'
import {
  IssuedProjectDocumentDto,
  IssueProjectDocumentDto,
  ProjectDocumentListDto,
  ProjectDocumentRevisionDto,
} from './dto/project-document.dto.js'

const projectId = uuidOr404('프로젝트 없음')
const documentId = uuidOr404('문서 없음')

/** 052 프로젝트 문서(RFP·제안서·회의록 등) */
@ApiTags('projects')
@Controller('projects/:id/documents')
export class ProjectDocumentsController {
  constructor(@Inject(ProjectDocuments) private readonly documents: ProjectDocuments) {}

  @Get()
  @ApiOkResponse({
    type: ProjectDocumentListDto,
    description: '문서마다 최신 판과 지난 판. 프로젝트를 볼 수 있는 사람',
  })
  @ApiProblems(401, 404)
  list(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
  ): Promise<ProjectDocumentListDto> {
    return this.documents.list(subject, id)
  }

  @Post()
  @ApiCreatedResponse({
    type: IssuedProjectDocumentDto,
    description:
      '업로드 준비 — 서명 업로드 URL. seriesId를 주면 그 문서의 새 판. 관리자·부문 아키텍트·리드 아키텍트·PM',
  })
  @ApiProblems(400, 401, 403, 404, 409, 422, 503)
  issue(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @ValidBody(IssueProjectDocumentDto) body: IssueProjectDocumentDto,
  ): Promise<IssuedProjectDocumentDto> {
    return this.documents.issue(subject, id, body)
  }

  @Post(':documentId/confirm')
  @HttpCode(200)
  @ApiOkResponse({
    type: ProjectDocumentRevisionDto,
    description: '올린 뒤 확인: 형식·크기·해시. 실패하면 자리를 지운다',
  })
  @ApiProblems(401, 404, 409, 422)
  confirm(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('documentId', documentId) documentId_: string,
  ): Promise<ProjectDocumentRevisionDto> {
    return this.documents.confirm(subject, id, documentId_)
  }

  @Get(':documentId/download')
  @ApiFoundResponse({ description: '원본 서명 URL(5분)로 이동 — 감사 기록에 남는다' })
  @ApiProblems(401, 404)
  async download(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('documentId', documentId) documentId_: string,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(302, await this.documents.downloadUrl(subject, id, documentId_))
  }

  @Delete(':documentId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '그 판 보관 — 목록에서 빠지고 파일·기록은 남는다' })
  @ApiProblems(401, 403, 404)
  archive(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Param('documentId', documentId) documentId_: string,
  ): Promise<void> {
    return this.documents.archive(subject, id, documentId_)
  }
}
