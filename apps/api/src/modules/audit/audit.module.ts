import { Global, Module } from '@nestjs/common'
import { AUDIT_REPOSITORY } from './application/audit.repository.js'
import { AuditRecorder } from './application/audit-recorder.js'
import { PrismaAuditRepository } from './infrastructure/prisma-audit.repository.js'

@Global()
@Module({
  providers: [AuditRecorder, { provide: AUDIT_REPOSITORY, useClass: PrismaAuditRepository }],
  exports: [AuditRecorder],
})
export class AuditModule {}
