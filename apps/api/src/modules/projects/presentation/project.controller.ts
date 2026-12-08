import { Controller, Get, Headers, Inject, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { CreateProjectDto, ProjectDto, ProjectService, UpdateProjectDto } from '../../taxonomy/index.js'
import { MemberCandidates } from '../application/member-candidates.js'
import { ProjectHub } from '../application/project-hub.js'
import {
  MemberCandidateDto,
  MemberCandidateQueryDto,
  NextProjectCodeDto,
  NextProjectCodeQueryDto,
  ProjectOverviewDto,
  ProjectPageDto,
  ProjectPortfolioQueryDto,
} from './dto/project-hub.dto.js'
import { uuidOr404 } from '../../../shared/http/uuid-param.js'
import { pageOf } from '../../../shared/http/pagination.js'

const projectId = uuidOr404('프로젝트 없음')

@ApiTags('projects')
@Controller('projects')
export class ProjectController {
  constructor(
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ProjectHub) private readonly hub: ProjectHub,
    @Inject(MemberCandidates) private readonly members: MemberCandidates,
  ) {}

  @Get()
  @ApiOkResponse({
    type: ProjectPageDto,
    description:
      '프로젝트 포트폴리오 — 부문 읽기 권한 범위(007 FR-030). 줄마다 단계·건강·다음 게이트·수(012 FR-006). 기본 정렬 = 진행 → 건강 → 가까운 게이트 기한 → 최근 활동',
  })
  @ApiProblems(400, 401)
  list(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ProjectPortfolioQueryDto) query: ProjectPortfolioQueryDto,
  ): Promise<ProjectPageDto> {
    return this.hub.portfolio(subject, {
      ...(query.q ? { q: query.q } : {}),
      ...(query.division ? { divisionCode: query.division } : {}),
      ...(query.clientId ? { clientId: query.clientId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.phase ? { phase: query.phase } : {}),
      ...(query.health ? { health: query.health } : {}),
      ...(query.sort ? { sort: query.sort } : {}),
      ...pageOf(query),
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

  @Get('next-code')
  @ApiOkResponse({
    type: NextProjectCodeDto,
    description:
      '새 프로젝트에 붙일 다음 코드(부문-연도-일련번호) — 그 부문 프로젝트를 관리할 수 있는 사람만',
  })
  @ApiProblems(400, 401, 403)
  async nextCode(
    @CurrentSubject() subject: Subject,
    @ValidQuery(NextProjectCodeQueryDto) query: NextProjectCodeQueryDto,
  ): Promise<NextProjectCodeDto> {
    return { code: await this.projects.nextCode(subject, query.division) }
  }

  @Get('member-candidates')
  @ApiOkResponse({
    type: [MemberCandidateDto],
    description: '리드 아키텍트·PM 후보(012 FR-002) — 그 부문 프로젝트를 관리할 수 있는 사람만',
  })
  @ApiProblems(400, 401, 403)
  candidates(
    @CurrentSubject() subject: Subject,
    @ValidQuery(MemberCandidateQueryDto) query: MemberCandidateQueryDto,
  ): Promise<MemberCandidateDto[]> {
    return this.members.list(subject, {
      division: query.division,
      role: query.role,
      ...(query.q ? { q: query.q } : {}),
    })
  }

  @Get(':id')
  @ApiOkResponse({
    type: ProjectDto,
    description: '프로젝트(관련 시스템·단계·팀·게이트 계획). 모아 보기는 /overview',
  })
  @ApiProblems(401, 404)
  get(@CurrentSubject() subject: Subject, @Param('id', projectId) id: string): Promise<ProjectDto> {
    return this.projects.get(subject, id)
  }

  @Get(':id/overview')
  @ApiOkResponse({
    type: ProjectOverviewDto,
    description:
      '프로젝트 허브(012 FR-003): 게이트 진행·결정·기술 적합성·컴플라이언스·AI 권고·활동·건강 이유. 각 항목은 원래 산출물 열람 규칙을 따른다',
  })
  @ApiProblems(401, 404)
  overview(
    @CurrentSubject() subject: Subject,
    @Param('id', projectId) id: string,
  ): Promise<ProjectOverviewDto> {
    return this.hub.overview(subject, id)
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
