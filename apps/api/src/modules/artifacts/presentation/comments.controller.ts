import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { CommentsService } from '../application/comments.service.js'
import { AddCommentDto, CommentDto } from './dto/comment.dto.js'

@ApiTags('comments')
@Controller('artifacts/:code')
export class CommentsController {
  constructor(@Inject(CommentsService) private readonly comments: CommentsService) {}

  @Get('versions/:versionNo/comments')
  @ApiOkResponse({ type: [CommentDto] })
  @ApiProblems(401, 404)
  list(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
  ): Promise<CommentDto[]> {
    return this.comments.list(subject, code, versionNo)
  }

  @Post('versions/:versionNo/comments')
  @ApiCreatedResponse({ type: CommentDto })
  @ApiProblems(400, 401, 403, 404, 409)
  add(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('versionNo', ParseIntPipe) versionNo: number,
    @ValidBody(AddCommentDto) body: AddCommentDto,
  ): Promise<CommentDto> {
    return this.comments.add(subject, code, versionNo, body)
  }

  @Delete('comments/:commentId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '지움(본인 댓글, 답글 없음)' })
  @ApiProblems(401, 403, 404, 409)
  async remove(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ): Promise<void> {
    await this.comments.remove(subject, code, commentId)
  }

  @Put('comments/:commentId/resolution')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '해결됨' })
  @ApiProblems(400, 401, 403, 404, 409)
  async resolve(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ): Promise<void> {
    await this.comments.setResolved(subject, code, commentId, true)
  }

  @Delete('comments/:commentId/resolution')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '다시 열림' })
  @ApiProblems(400, 401, 403, 404, 409)
  async reopen(
    @CurrentSubject() subject: Subject,
    @Param('code') code: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ): Promise<void> {
    await this.comments.setResolved(subject, code, commentId, false)
  }
}
