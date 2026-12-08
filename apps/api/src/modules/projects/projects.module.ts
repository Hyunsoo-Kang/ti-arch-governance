import { AdvisorModule } from '../advisor/index.js'
import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { DecisionsModule } from '../decisions/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { MemberCandidates } from './application/member-candidates.js'
import { ProjectHub } from './application/project-hub.js'
import { ProjectHubReader } from './application/hub-reader.js'
import { ProjectController } from './presentation/project.controller.js'

/** 012 프로젝트 허브: 여러 영역을 읽기만 하는 조회 모듈(spec Complexity) */
@Module({
  imports: [TaxonomyModule, ArtifactsModule, BaselinesModule, DecisionsModule, AdvisorModule],
  controllers: [ProjectController],
  providers: [ProjectHub, ProjectHubReader, MemberCandidates],
})
export class ProjectsModule {}
