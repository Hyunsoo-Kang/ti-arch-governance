import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'

export type Theme = 'light' | 'dark' | 'system'

@Injectable()
export class SetThemeHandler {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(userId: string, theme: Theme): Promise<void> {
    await this.db.client.user.update({ where: { id: userId }, data: { theme } })
  }
}
