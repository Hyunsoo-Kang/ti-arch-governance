import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { AuthIdentityRepository } from '../application/auth-identity.repository.js'

@Injectable()
export class PrismaAuthIdentityRepository implements AuthIdentityRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async recordEmailLogin(userId: string, email: string, at: Date): Promise<void> {
    await this.db.client.authIdentity.upsert({
      where: { provider_subject: { provider: 'email_code', subject: email } },
      update: { lastUsedAt: at },
      create: { userId, provider: 'email_code', subject: email, lastUsedAt: at },
    })
  }
}
