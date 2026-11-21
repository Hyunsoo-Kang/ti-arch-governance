import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'

export interface ArchitectEntry {
  userId: string
  name: string
  divisionCodes: DivisionCode[]
}

@Injectable()
export class ArchitectDirectory {
  constructor(@Inject(Database) private readonly db: Database) {}

  async architects(area: ArchitectArea, divisions: readonly DivisionCode[]): Promise<ArchitectEntry[]> {
    const rows = await this.db.client.roleAssignment.findMany({
      where: {
        role: 'architect',
        architectArea: area,
        revokedAt: null,
        division: { code: { in: [...divisions] } },
        user: { status: 'active' },
      },
      select: { userId: true, user: { select: { name: true } }, division: { select: { code: true } } },
      orderBy: [{ user: { name: 'asc' } }],
    })
    const byUser = new Map<string, ArchitectEntry>()
    for (const row of rows) {
      const entry = byUser.get(row.userId) ?? { userId: row.userId, name: row.user.name, divisionCodes: [] }
      if (row.division) entry.divisionCodes.push(row.division.code as DivisionCode)
      byUser.set(row.userId, entry)
    }
    return [...byUser.values()]
  }
}
