import { Controller, Get, HttpCode, Inject, Post } from '@nestjs/common'
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { InboxService } from '../application/inbox.service.js'
import { ListInboxQuery } from '../application/list-inbox.query.js'
import {
  MarkReadDto,
  NotificationPageDto,
  NotificationsQueryDto,
  WorkItemPageDto,
  WorkItemsQueryDto,
} from './dto/inbox.dto.js'
import { DEFAULT_PAGE_LIMIT } from '../../../shared/http/pagination.js'

@ApiTags('inbox')
@Controller('inbox')
export class InboxController {
  constructor(
    @Inject(ListInboxQuery) private readonly inbox: ListInboxQuery,
    @Inject(InboxService) private readonly commands: InboxService,
  ) {}

  @Get('work-items')
  @ApiOkResponse({ type: WorkItemPageDto })
  @ApiProblems(400, 401)
  workItems(@CurrentSubject() subject: Subject, @ValidQuery(WorkItemsQueryDto) query: WorkItemsQueryDto) {
    return this.inbox.workItems(subject, {
      done: query.done ?? false,
      divisionCode: query.divisionCode,
      cursor: query.cursor,
      limit: query.limit ?? DEFAULT_PAGE_LIMIT,
    })
  }

  @Get('notifications')
  @ApiOkResponse({
    type: NotificationPageDto,
    description: '자동 갱신은 x-passive: 1 헤더를 붙여 세션 활동으로 치지 않는다',
  })
  @ApiProblems(400, 401)
  notifications(
    @CurrentSubject() subject: Subject,
    @ValidQuery(NotificationsQueryDto) query: NotificationsQueryDto,
  ) {
    return this.inbox.notifications(subject, {
      unread: query.unread ?? false,
      cursor: query.cursor,
      limit: query.limit ?? DEFAULT_PAGE_LIMIT,
    })
  }

  @Post('notifications/read')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '처리됨' })
  @ApiProblems(400, 401)
  async read(@CurrentSubject() subject: Subject, @ValidBody(MarkReadDto) body: MarkReadDto): Promise<void> {
    await this.commands.markRead(subject, body)
  }
}
