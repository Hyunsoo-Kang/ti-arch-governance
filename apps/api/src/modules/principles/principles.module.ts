import { Module } from '@nestjs/common'
import { ArtifactsModule } from '../artifacts/index.js'

@Module({ imports: [ArtifactsModule] })
export class PrinciplesModule {}
