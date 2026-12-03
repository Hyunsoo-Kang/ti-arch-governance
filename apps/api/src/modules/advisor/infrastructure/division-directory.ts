import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'

export interface DivisionRow {
  id: string
  code: string
  name: string
}

@Injectable()
export class DivisionDirectory {
  constructor(@Inject(Database) private readonly db: Database) {}

  async idOf(code: string): Promise<string | null> {
    return (await this.db.client.division.findUnique({ where: { code }, select: { id: true } }))?.id ?? null
  }

  /** readable이 null이면 전부 */
  list(readable: readonly string[] | null): Promise<DivisionRow[]> {
    return this.db.client.division.findMany({
      where: readable ? { code: { in: [...readable] } } : {},
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, name: true },
    })
  }

  async codesOf(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return []
    const rows = await this.db.client.division.findMany({
      where: { id: { in: [...ids] } },
      select: { code: true },
    })
    return rows.map((r) => r.code)
  }

  async projectSystemIds(projectId: string): Promise<string[]> {
    const rows = await this.db.client.projectSystem.findMany({
      where: { projectId },
      select: { systemId: true },
    })
    return rows.map((r) => r.systemId)
  }
}
