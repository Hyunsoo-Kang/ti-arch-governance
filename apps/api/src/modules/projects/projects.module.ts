import { AdvisorModule } from '../advisor/index.js'
import { Module } from '@nestjs/common'
import { APP_CONFIG } from '../../shared/config/config.module.js'
import type { AppConfig } from '../../shared/config/config.schema.js'
import { LocalStorage, NoStorage } from '../../shared/storage/local-storage.js'
import { SupabaseStorage } from '../../shared/storage/supabase-storage.js'
import { ArtifactsModule } from '../artifacts/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { DecisionsModule } from '../decisions/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { MemberCandidates } from './application/member-candidates.js'
import { PROJECT_DOCUMENT_STORAGE, ProjectDocuments } from './application/project-documents.js'
import { ProjectHub } from './application/project-hub.js'
import { ProjectHubReader } from './application/hub-reader.js'
import { ProjectDocumentsController } from './presentation/project-documents.controller.js'
import { ProjectController } from './presentation/project.controller.js'

/** 012 프로젝트 허브(여러 영역을 읽기만 하는 조회)와 052 프로젝트 문서 */
@Module({
  imports: [TaxonomyModule, ArtifactsModule, BaselinesModule, DecisionsModule, AdvisorModule],
  controllers: [ProjectController, ProjectDocumentsController],
  providers: [
    ProjectHub,
    ProjectHubReader,
    MemberCandidates,
    ProjectDocuments,
    {
      // AI 첨부와 같은 비공개 버킷(ADR-0024), 키 접두사 projects/
      provide: PROJECT_DOCUMENT_STORAGE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        config.OBJECT_STORAGE === 'local'
          ? new LocalStorage(config)
          : config.OBJECT_STORAGE === 'supabase' && config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
            ? new SupabaseStorage(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
            : new NoStorage(),
    },
  ],
})
export class ProjectsModule {}
