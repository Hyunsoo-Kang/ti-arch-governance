import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { TechnologyService } from '../application/technology.service.js'
import {
  CreateTechnologyDto,
  MergeTechnologyDto,
  TechnologyDto,
  TechnologyPageDto,
  TechnologyQueryDto,
  UpdateTechnologyDto,
} from './dto/taxonomy.dto.js'

const techId = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '기술 없음') })

@ApiTags('technologies')
@Controller('technologies')
export class TechnologyController {
  constructor(@Inject(TechnologyService) private readonly technologies: TechnologyService) {}

  @Get()
  @ApiOkResponse({ type: TechnologyPageDto, description: '기술 검색 — 이름·별칭 (FR-003a)' })
  @ApiProblems(400, 401)
  search(@ValidQuery(TechnologyQueryDto) query: TechnologyQueryDto): Promise<TechnologyPageDto> {
    return this.technologies.search({
      ...(query.q ? { q: query.q } : {}),
      includeInactive: query.includeInactive ?? false,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Post()
  @ApiCreatedResponse({
    type: TechnologyDto,
    description: '기술 등록 — 아키텍트·관리자. 겹치면 409(technology-exists, existing)',
  })
  @ApiProblems(400, 401, 403, 409)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateTechnologyDto) body: CreateTechnologyDto,
  ): Promise<TechnologyDto> {
    return this.technologies.create(subject, body)
  }

  @Patch(':id')
  @ApiOkResponse({ type: TechnologyDto, description: '이름·별칭·기본 카테고리·사용 여부 (관리자)' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', techId) id: string,
    @ValidBody(UpdateTechnologyDto) body: UpdateTechnologyDto,
  ): Promise<TechnologyDto> {
    return this.technologies.update(subject, id, body)
  }

  @Post(':id/merge')
  @HttpCode(200)
  @ApiOkResponse({
    type: TechnologyDto,
    description: '이 기술을 다른 기술로 병합 (관리자). 남는 기술을 돌려준다',
  })
  @ApiProblems(401, 403, 404, 409)
  merge(
    @CurrentSubject() subject: Subject,
    @Param('id', techId) id: string,
    @ValidBody(MergeTechnologyDto) body: MergeTechnologyDto,
  ): Promise<TechnologyDto> {
    return this.technologies.merge(subject, id, body.intoId)
  }
}
