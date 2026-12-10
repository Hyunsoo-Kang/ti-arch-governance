import { Global, Module } from '@nestjs/common'
import { BaselinesModule } from '../baselines/index.js'
import { AuditModule } from '../audit/index.js'
import { BaselineViolationSource, TechIntelModule } from '../tech-intel/index.js'
import { ClientSolutionsService } from './application/client-solutions.service.js'
import { StackUsageQuery } from './application/stack-usage.js'
import { StackViolations } from './application/stack-violations.js'
import { SystemStackService } from './application/system-stack.service.js'
import { ClientSolutionsController } from './presentation/client-solutions.controller.js'
import { StackUsageController } from './presentation/stack-usage.controller.js'
import { SystemStackController } from './presentation/system-stack.controller.js'

/**
 * 045 시스템 서버 구성(서버·구성 요소 버전). 기술 동향 배치가 쓰는 기준선 위반 출처(BaselineViolationSource)를 전역으로 내놓는다 —
 * 기술 동향 모듈이 이 모듈을 가져오면 순환이 생기기 때문
 */
@Global()
@Module({
  imports: [AuditModule, BaselinesModule, TechIntelModule],
  controllers: [SystemStackController, StackUsageController, ClientSolutionsController],
  providers: [
    SystemStackService,
    ClientSolutionsService,
    StackViolations,
    StackUsageQuery,
    { provide: BaselineViolationSource, useExisting: StackViolations },
  ],
  exports: [BaselineViolationSource, SystemStackService, ClientSolutionsService],
})
export class SystemStackModule {}
