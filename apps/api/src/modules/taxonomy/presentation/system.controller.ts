import { Controller, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { SystemService } from '../application/system.service.js'
import {
  CreateSystemDto,
  MergeSystemDto,
  SystemDto,
  SystemPageDto,
  SystemQueryDto,
  UpdateSystemDto,
} from './dto/system.dto.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { pageOf } from '../../../shared/http/pagination.js'

const systemId = uuidOr404('시스템 없음')

@ApiTags('systems')
@Controller('systems')
export class SystemController {
  constructor(@Inject(SystemService) private readonly systems: SystemService) {}

  @Get()
  @ApiOkResponse({ type: SystemPageDto, description: '시스템 검색 — 이름·별칭 (004 FR-005)' })
  @ApiProblems(400, 401)
  search(@ValidQuery(SystemQueryDto) query: SystemQueryDto): Promise<SystemPageDto> {
    return this.systems.search({
      ...(query.q ? { q: query.q } : {}),
      ...(query.clientId ? { clientId: query.clientId } : {}),
      includeInactive: query.includeInactive ?? false,
      ...pageOf(query),
    })
  }

  @Post()
  @ApiCreatedResponse({
    type: SystemDto,
    description:
      '시스템 등록 — ADR을 만들 수 있는 사용자(소속 부문은 권한 범위). 겹치면 409(system-exists, existing)',
  })
  @ApiProblems(400, 401, 403, 409)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateSystemDto) body: CreateSystemDto,
  ): Promise<SystemDto> {
    return this.systems.create(subject, body)
  }

  @Patch(':id')
  @ApiOkResponse({ type: SystemDto, description: '이름·별칭·소속 부문·사용 여부 (관리자)' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', systemId) id: string,
    @ValidBody(UpdateSystemDto) body: UpdateSystemDto,
  ): Promise<SystemDto> {
    return this.systems.update(subject, id, body)
  }

  @Post(':id/merge')
  @HttpCode(200)
  @ApiOkResponse({
    type: SystemDto,
    description: '이 시스템을 다른 시스템으로 병합 (관리자). 남는 시스템을 돌려준다',
  })
  @ApiProblems(401, 403, 404, 409)
  merge(
    @CurrentSubject() subject: Subject,
    @Param('id', systemId) id: string,
    @ValidBody(MergeSystemDto) body: MergeSystemDto,
  ): Promise<SystemDto> {
    return this.systems.merge(subject, id, body.intoId)
  }
}
