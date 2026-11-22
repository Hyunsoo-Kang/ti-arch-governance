import { Module } from '@nestjs/common'
import { TaxonomyService } from './application/taxonomy.service.js'
import { TechnologyService } from './application/technology.service.js'
import { TaxonomyController } from './presentation/taxonomy.controller.js'
import { TechnologyController } from './presentation/technology.controller.js'

@Module({
  controllers: [TaxonomyController, TechnologyController],
  providers: [TaxonomyService, TechnologyService],
  exports: [TaxonomyService, TechnologyService],
})
export class TaxonomyModule {}
