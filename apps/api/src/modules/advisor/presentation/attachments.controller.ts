import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common'
import { ApiCreatedResponse, ApiFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { AttachmentsService } from '../application/attachments.service.js'
import { RequestService } from '../application/request.service.js'
import { AttachmentDto, IssueAttachmentDto, IssuedAttachmentDto } from './dto/advisor.dto.js'

const attachmentId = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '첨부 없음') })

@ApiTags('advisor')
@Controller('advisor/attachments')
export class AttachmentsController {
  constructor(
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(RequestService) private readonly requests: RequestService,
  ) {}

  @Post()
  @ApiCreatedResponse({
    type: IssuedAttachmentDto,
    description: '업로드 준비 — 서명 업로드 URL(FR-001a, research R4)',
  })
  @ApiProblems(400, 401, 422, 503)
  async issue(
    @CurrentSubject() subject: Subject,
    @ValidBody(IssueAttachmentDto) body: IssueAttachmentDto,
  ): Promise<IssuedAttachmentDto> {
    await this.requests.requireAvailable()
    return this.attachments.issue(subject, body)
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOkResponse({ type: AttachmentDto, description: '올린 뒤 확인: 형식·크기·쪽 수·암호 검사, 가림 개수' })
  @ApiProblems(401, 404, 409, 422)
  confirm(@CurrentSubject() subject: Subject, @Param('id', attachmentId) id: string): Promise<AttachmentDto> {
    return this.attachments.confirm(subject, id)
  }

  @Get(':id/download')
  @ApiFoundResponse({ description: '원본 서명 URL(5분)로 이동 — 업로더·감사자만(FR-001b)' })
  @ApiProblems(401, 404)
  async download(
    @CurrentSubject() subject: Subject,
    @Param('id', attachmentId) id: string,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(302, await this.attachments.downloadUrl(subject, id))
  }
}
