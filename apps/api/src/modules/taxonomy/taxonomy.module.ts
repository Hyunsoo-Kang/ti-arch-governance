import { Module } from '@nestjs/common'
import { TaxonomyService } from './application/taxonomy.service.js'
import { TaxonomyController } from './presentation/taxonomy.controller.js'

@Module({ controllers: [TaxonomyController], providers: [TaxonomyService], exports: [TaxonomyService] })
export class TaxonomyModule {}
