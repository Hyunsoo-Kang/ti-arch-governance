import { Global, Module } from '@nestjs/common'
import { AUDIT_REPOSITORY } from './application/audit.repository.js'
import { AuditRecorder } from './application/audit-recorder.js'
import { ListAuditQuery } from './application/list-audit.query.js'
import { PrismaAuditRepository } from './infrastructure/prisma-audit.repository.js'
import { AuditController } from './presentation/audit.controller.js'

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditRecorder, ListAuditQuery, { provide: AUDIT_REPOSITORY, useClass: PrismaAuditRepository }],
  exports: [AuditRecorder],
})
export class AuditModule {}
