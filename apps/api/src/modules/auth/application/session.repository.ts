export interface StoredSession {
  id: string
  userId: string
  expiresAt: Date
  lastSeenAt: Date
  revokedAt: Date | null
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY')

export interface SessionRepository {
  create(input: {
    userId: string
    tokenHash: Buffer
    expiresAt: Date
    lastSeenAt: Date
    userAgent: string | null
    ip: string | null
  }): Promise<StoredSession>
  findByTokenHash(tokenHash: Buffer): Promise<StoredSession | null>
  touch(id: string, at: Date): Promise<void>
  revoke(id: string, at: Date): Promise<void>
  revokeAllForUser(userId: string, at: Date): Promise<number>
}
