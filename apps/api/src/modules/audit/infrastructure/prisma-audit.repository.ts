import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { AuditRecord, AuditRepository } from '../application/audit.repository.js'

const json = (value: AuditRecord['before']) => (value === null ? Prisma.DbNull : value)

@Injectable()
export class PrismaAuditRepository implements AuditRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async append(record: AuditRecord): Promise<void> {
    await this.db.client.auditEntry.create({
      data: { ...record, before: json(record.before), after: json(record.after) },
    })
  }
}
