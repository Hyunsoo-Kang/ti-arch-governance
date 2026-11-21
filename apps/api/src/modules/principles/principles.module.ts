import { Inject, Module, type OnModuleInit } from '@nestjs/common'
import { ArtifactsModule, PLAIN_TEXT, type PlainTextExtractors } from '../artifacts/index.js'
import { UsersModule } from '../users/index.js'
import { PRINCIPLE_REPOSITORY } from './application/principle.repository.js'
import { PrincipleViews } from './application/principle-views.js'
import { PrincipleWriter } from './application/principle-writer.js'
import { parseBody, plainTextOf } from './domain/principle-body.js'
import { PrismaPrincipleRepository } from './infrastructure/prisma-principle.repository.js'
import { PrinciplesController } from './presentation/principles.controller.js'

@Module({
  imports: [ArtifactsModule, UsersModule],
  controllers: [PrinciplesController],
  providers: [
    PrincipleWriter,
    PrincipleViews,
    { provide: PRINCIPLE_REPOSITORY, useClass: PrismaPrincipleRepository },
  ],
})
export class PrinciplesModule implements OnModuleInit {
  constructor(@Inject(PLAIN_TEXT) private readonly text: PlainTextExtractors) {}

  onModuleInit(): void {
    this.text.register('PRN', (body) => {
      try {
        return plainTextOf(parseBody(body))
      } catch {
        return ''
      }
    })
  }
}
