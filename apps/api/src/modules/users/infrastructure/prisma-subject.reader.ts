import { Inject, Injectable } from '@nestjs/common'
import { type DivisionCode, type Subject, withAdminReach } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { SubjectReader } from '../application/subject.reader.js'

@Injectable()
export class PrismaSubjectReader implements SubjectReader {
  constructor(@Inject(Database) private readonly db: Database) {}

  async load(userId: string): Promise<Subject | null> {
    const user = await this.db.client.user.findUnique({
      where: { id: userId },
      select: {
        status: true,
        assignments: {
          where: { revokedAt: null },
          select: { role: true, architectArea: true, division: { select: { code: true } } },
        },
      },
    })
    if (!user) return null
    return withAdminReach({
      userId,
      active: user.status === 'active',
      assignments: user.assignments.map((a) => ({
        role: a.role,
        architectArea: a.architectArea,
        divisionCode: (a.division?.code ?? null) as DivisionCode | null,
      })),
    })
  }
}
