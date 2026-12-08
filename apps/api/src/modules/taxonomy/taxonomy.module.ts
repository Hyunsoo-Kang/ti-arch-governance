import { Module } from '@nestjs/common'
import { UsersModule } from '../users/index.js'
import { ProjectService } from './application/project.service.js'
import { SystemService } from './application/system.service.js'
import { ClientService } from './application/client.service.js'
import { ClientController } from './presentation/client.controller.js'
import { TaxonomyService } from './application/taxonomy.service.js'
import { TechnologyService } from './application/technology.service.js'
import { SystemController } from './presentation/system.controller.js'
import { TaxonomyController } from './presentation/taxonomy.controller.js'
import { TechnologyController } from './presentation/technology.controller.js'

@Module({
  imports: [UsersModule],
  controllers: [TaxonomyController, TechnologyController, SystemController, ClientController],
  providers: [TaxonomyService, TechnologyService, SystemService, ProjectService, ClientService],
  exports: [TaxonomyService, TechnologyService, SystemService, ProjectService, ClientService],
})
export class TaxonomyModule {}
