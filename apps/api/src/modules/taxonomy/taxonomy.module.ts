import { Module } from '@nestjs/common'
import { ProjectService } from './application/project.service.js'
import { SystemService } from './application/system.service.js'
import { TaxonomyService } from './application/taxonomy.service.js'
import { TechnologyService } from './application/technology.service.js'
import { ProjectController } from './presentation/project.controller.js'
import { SystemController } from './presentation/system.controller.js'
import { TaxonomyController } from './presentation/taxonomy.controller.js'
import { TechnologyController } from './presentation/technology.controller.js'

@Module({
  controllers: [TaxonomyController, TechnologyController, SystemController, ProjectController],
  providers: [TaxonomyService, TechnologyService, SystemService, ProjectService],
  exports: [TaxonomyService, TechnologyService, SystemService, ProjectService],
})
export class TaxonomyModule {}
