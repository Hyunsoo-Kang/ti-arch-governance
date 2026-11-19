import { Inject, Injectable } from '@nestjs/common'
import { isSessionValid, newSessionTimes, shouldTouch } from '../domain/session'
import { generateToken, hashToken } from './secure-token'
import { SESSION_REPOSITORY, type SessionRepository } from './session.repository'

export interface IssuedSession {
  token: string
  expiresAt: Date
}

@Injectable()
export class SessionService {
  constructor(@Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository) {}

  async issue(
    userId: string,
    meta: { userAgent: string | null; ip: string | null },
    now = new Date(),
  ): Promise<IssuedSession> {
    const token = generateToken()
    const times = newSessionTimes(now)
    await this.sessions.create({ userId, tokenHash: hashToken(token), ...times, ...meta })
    return { token, expiresAt: times.expiresAt }
  }

  async resolve(
    token: string,
    passive: boolean,
    now = new Date(),
  ): Promise<{ sessionId: string; userId: string } | null> {
    const session = await this.sessions.findByTokenHash(hashToken(token))
    if (!session || !isSessionValid(session, now)) return null
    if (shouldTouch(session, now, passive)) await this.sessions.touch(session.id, now)
    return { sessionId: session.id, userId: session.userId }
  }

  revoke(sessionId: string, now = new Date()): Promise<void> {
    return this.sessions.revoke(sessionId, now)
  }

  revokeAllForUser(userId: string, now = new Date()): Promise<number> {
    return this.sessions.revokeAllForUser(userId, now)
  }
}
