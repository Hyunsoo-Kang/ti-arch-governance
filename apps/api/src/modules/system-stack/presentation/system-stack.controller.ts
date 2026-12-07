import { Controller, Get, Inject, Param, Put } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { SystemStackService } from '../application/system-stack.service.js'
import { SaveSystemStackDto, SystemStackDto } from './dto/system-stack.dto.js'

@ApiTags('systems')
@Controller('systems')
export class SystemStackController {
  constructor(@Inject(SystemStackService) private readonly stacks: SystemStackService) {}

  @Get(':id/stack')
  @ApiOkResponse({
    type: SystemStackDto,
    description: '시스템 서버 구성(서버·구성 요소의 정확한 버전)과 버전별 지원 종료·취약점 (045)',
  })
  @ApiProblems(401, 404)
  get(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('시스템 없음')) id: string,
  ): Promise<SystemStackDto> {
    return this.stacks.get(subject, id)
  }

  @Put(':id/stack')
  @ApiOkResponse({
    type: SystemStackDto,
    description: '서버 구성 전체 저장 — 관리자, 그 부문 아키텍트·수행팀. version이 다르면 409',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  save(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('시스템 없음')) id: string,
    @ValidBody(SaveSystemStackDto) body: SaveSystemStackDto,
  ): Promise<SystemStackDto> {
    return this.stacks.save(subject, id, body)
  }
}
