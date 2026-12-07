import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/index.js'
import { IntelSources } from './application/sources.js'
import { TechIntelReader } from './application/tech-intel-reader.js'
import { TechIntelSourcesAdmin } from './application/tech-intel-sources-admin.js'
import { TechIntelSync } from './application/tech-intel-sync.js'
import { TechIntelController } from './presentation/tech-intel.controller.js'

/** 043 기술 동향: 공식 릴리스·지원 종료·취약점 수집, 기준표 요약, 웹훅 알림 */
@Module({
  imports: [AuditModule],
  controllers: [TechIntelController],
  providers: [IntelSources, TechIntelSync, TechIntelReader, TechIntelSourcesAdmin],
  exports: [TechIntelReader, TechIntelSync],
})
export class TechIntelModule {}
