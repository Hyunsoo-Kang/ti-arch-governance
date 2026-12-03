import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'

export interface JudgmentRow {
  feature: string
  purpose: string
  actorId: string
  targetType: string | null
  targetId: string | null
  ok: boolean
  model: string | null
  questions: number
  latencyMs: number
  inputTokens: number
}

@Injectable()
export class JudgmentStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async record(row: JudgmentRow): Promise<void> {
    await this.db.client.aiJudgment.create({ data: row })
  }
}
