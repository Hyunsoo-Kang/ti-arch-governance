import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/index.js'
import { TechIntelModule } from '../tech-intel/index.js'
import { SystemStackService } from './application/system-stack.service.js'
import { SystemStackController } from './presentation/system-stack.controller.js'

/** 045 시스템 서버 구성(서버·구성 요소 버전) */
@Module({
  imports: [AuditModule, TechIntelModule],
  controllers: [SystemStackController],
  providers: [SystemStackService],
})
export class SystemStackModule {}
