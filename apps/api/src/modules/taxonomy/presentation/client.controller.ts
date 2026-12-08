import { Controller, Get, Inject, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { ClientService } from '../application/client.service.js'
import { ClientDto, ClientQueryDto, CreateClientDto, UpdateClientDto } from './dto/client.dto.js'

@ApiTags('clients')
@Controller('clients')
export class ClientController {
  constructor(@Inject(ClientService) private readonly clients: ClientService) {}

  @Get()
  @ApiOkResponse({ type: [ClientDto], description: '볼 수 있는 부문의 고객사 (053)' })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ClientQueryDto) query: ClientQueryDto,
  ): Promise<ClientDto[]> {
    return this.clients.list(subject, { division: query.division, includeInactive: query.includeInactive })
  }

  @Post()
  @ApiCreatedResponse({
    type: ClientDto,
    description: '고객사 만들기 — 관리자, 그 부문 아키텍트. 부문 안에서 이름이 겹치면 409',
  })
  @ApiProblems(400, 401, 403, 409)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateClientDto) body: CreateClientDto,
  ): Promise<ClientDto> {
    return this.clients.create(subject, body)
  }

  @Patch(':id')
  @ApiOkResponse({ type: ClientDto, description: '이름·별칭·사용 여부 — 관리자, 그 부문 아키텍트' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', uuidOr404('고객사 없음')) id: string,
    @ValidBody(UpdateClientDto) body: UpdateClientDto,
  ): Promise<ClientDto> {
    return this.clients.update(subject, id, body)
  }
}
