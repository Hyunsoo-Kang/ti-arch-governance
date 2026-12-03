import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'

@Injectable()
export class AdrImportCleanup {
  constructor(@Inject(Database) private readonly db: Database) {}

  async run(): Promise<{ deleted: number }> {
    const { count } = await this.db.client.adrImportBatch.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    })
    return { deleted: count }
  }
}
