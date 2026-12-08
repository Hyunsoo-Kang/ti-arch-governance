import { Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { TechnologyService } from '../application/technology.service.js'
import {
  CreateRelationDto,
  CreateTechnologyDto,
  MergeTechnologyDto,
  TechnologyDto,
  TechnologyPageDto,
  TechnologyQueryDto,
  UpdateTechnologyDto,
} from './dto/taxonomy.dto.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { pageOf } from '../../../shared/http/pagination.js'

const techId = uuidOr404('기술 없음')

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
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      includeInactive: query.includeInactive ?? false,
      ...pageOf(query),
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

  @Get(':id')
  @ApiOkResponse({ type: TechnologyDto, description: '기술 하나와 관계' })
  @ApiProblems(401, 404)
  get(@Param('id', techId) id: string): Promise<TechnologyDto> {
    return this.technologies.get(id)
  }

  @Post(':id/relations')
  @ApiCreatedResponse({
    type: TechnologyDto,
    description: '관계 추가 — 아키텍트·관리자. 자기·중복·순환은 409(technology-relation-invalid)',
  })
  @ApiProblems(400, 401, 403, 404, 409)
  addRelation(
    @CurrentSubject() subject: Subject,
    @Param('id', techId) id: string,
    @ValidBody(CreateRelationDto) body: CreateRelationDto,
  ): Promise<TechnologyDto> {
    return this.technologies.addRelation(subject, id, body)
  }

  @Delete(':id/relations/:relationId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '관계 삭제 — 아키텍트·관리자' })
  @ApiProblems(401, 403, 404)
  async removeRelation(
    @CurrentSubject() subject: Subject,
    @Param('id', techId) id: string,
    @Param('relationId', techId) relationId: string,
  ): Promise<void> {
    await this.technologies.removeRelation(subject, id, relationId)
  }
}
