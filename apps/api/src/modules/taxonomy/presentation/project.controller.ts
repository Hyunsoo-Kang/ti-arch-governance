import { Controller, Get, Headers, Inject, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { ProjectService } from '../application/project.service.js'
import {
  CreateProjectDto,
  ProjectDto,
  ProjectPageDto,
  ProjectQueryDto,
  UpdateProjectDto,
} from './dto/project.dto.js'

const projectId = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '프로젝트 없음') })

@ApiTags('projects')
@Controller('projects')
export class ProjectController {
  constructor(@Inject(ProjectService) private readonly projects: ProjectService) {}

  @Get()
  @ApiOkResponse({ type: ProjectPageDto, description: '프로젝트 목록 — 부문 읽기 권한 범위 (007 FR-030)' })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ProjectQueryDto) query: ProjectQueryDto,
  ): Promise<ProjectPageDto> {
    return this.projects.list(subject, {
      ...(query.q ? { q: query.q } : {}),
      ...(query.division ? { divisionCode: query.division } : {}),
      ...(query.status ? { status: query.status } : {}),
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    })
  }

  @Post()
  @ApiCreatedResponse({
    type: ProjectDto,
    description: '프로젝트 등록 — 관리자·그 부문 아키텍트. 코드 중복 409',
  })
  @ApiProblems(400, 401, 403, 409)
  create(
    @CurrentSubject() subject: Subject,
    @ValidBody(CreateProjectDto) body: CreateProjectDto,
  ): Promise<ProjectDto> {
    return this.projects.create(subject, body)
  }

  @Get(':id')
  @ApiOkResponse({
    type: ProjectDto,
    description: '프로젝트 상세(관련 시스템). ADR·리뷰는 목록 API의 projectCode로',
  })
  @ApiProblems(401, 404)
  get(@CurrentSubject() subject: Subject, @Param('id', projectId) id: string): Promise<ProjectDto> {
    return this.projects.get(subject, id)
  }

  @Patch(':id')
  @ApiHeader({ name: 'If-Match', required: true, description: '프로젝트 etag' })
  @ApiOkResponse({ type: ProjectDto, description: '수정·종료 — If-Match(etag). 부문은 바꿀 수 없다' })
  @ApiProblems(400, 401, 403, 404, 409)
  update(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @ValidBody(UpdateProjectDto) body: UpdateProjectDto,
  ): Promise<ProjectDto> {
    return this.projects.update(subject, id, ifMatch, body)
  }
}
