import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, ArtifactType } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { IdCounter } from '../application/artifact.repository.js'

@Injectable()
export class PrismaIdCounter implements IdCounter {
  constructor(@Inject(Database) private readonly db: Database) {}

  async next(type: ArtifactType, area: ArchitectArea | null): Promise<number> {
    const rows = await this.db.client.$queryRaw<{ value: number }[]>`
      INSERT INTO id_counter (type, architect_area, next)
      VALUES (${type}::"ArtifactType", ${area ?? '-'}, 2)
      ON CONFLICT (type, architect_area) DO UPDATE SET next = id_counter.next + 1
      RETURNING next - 1 AS value`
    const value = rows[0]?.value
    if (value === undefined) throw new Error('ID 발급 실패')
    return value
  }
}
