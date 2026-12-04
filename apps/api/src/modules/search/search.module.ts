import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'
import { SearchQuery } from './application/search.query.js'
import { SearchController } from './presentation/search.controller.js'

@Module({ imports: [ArtifactsModule], controllers: [SearchController], providers: [SearchQuery] })
export class SearchModule {}
