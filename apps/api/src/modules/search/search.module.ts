import { Module } from '@nestjs/common'
import { SearchQuery } from './application/search.query.js'
import { SearchController } from './presentation/search.controller.js'

@Module({ controllers: [SearchController], providers: [SearchQuery] })
export class SearchModule {}
