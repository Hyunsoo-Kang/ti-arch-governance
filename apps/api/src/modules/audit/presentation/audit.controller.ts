import { Controller, Get, Inject } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidQuery } from '../../../shared/http/valid-body.js'
import { ListAuditQuery } from '../application/list-audit.query.js'
import { AuditPageDto, ListAuditQueryDto } from './dto/audit.dto.js'
import { DEFAULT_PAGE_LIMIT } from '../../../shared/http/pagination.js'

@ApiTags('audit')
@Controller('audit')
export class AuditController {
  constructor(@Inject(ListAuditQuery) private readonly listAudit: ListAuditQuery) {}

  @Get()
  @ApiOkResponse({ type: AuditPageDto, description: '관리자·감사자. 수정·삭제 API는 없다' })
  @ApiProblems(400, 401, 403)
  list(@CurrentSubject() subject: Subject, @ValidQuery(ListAuditQueryDto) query: ListAuditQueryDto) {
    return this.listAudit.execute(subject, {
      from: query.from,
      to: query.to,
      actorId: query.actorId,
      actor: query.actor,
      targetType: query.targetType,
      targetId: query.targetId,
      actionPrefix: query.actionPrefix,
      cursor: query.cursor,
      page: query.page,
      limit: query.limit ?? DEFAULT_PAGE_LIMIT,
    })
  }
}
