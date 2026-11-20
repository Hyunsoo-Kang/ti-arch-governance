import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { SessionRepository, StoredSession } from '../application/session.repository.js'

const select = { id: true, userId: true, expiresAt: true, lastSeenAt: true, revokedAt: true } as const

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  create(input: Parameters<SessionRepository['create']>[0]): Promise<StoredSession> {
    return this.db.client.session.create({
      data: { ...input, tokenHash: new Uint8Array(input.tokenHash) },
      select,
    })
  }

  findByTokenHash(tokenHash: Buffer): Promise<StoredSession | null> {
    return this.db.client.session.findUnique({ where: { tokenHash: new Uint8Array(tokenHash) }, select })
  }

  async touch(id: string, at: Date): Promise<void> {
    await this.db.client.session.update({ where: { id }, data: { lastSeenAt: at } })
  }

  async revoke(id: string, at: Date): Promise<void> {
    await this.db.client.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: at } })
  }

  async revokeAllForUser(userId: string, at: Date): Promise<number> {
    const result = await this.db.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: at },
    })
    return result.count
  }
}
