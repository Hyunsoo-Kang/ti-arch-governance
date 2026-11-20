import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import {
  isSessionValid,
  newSessionTimes,
  type SessionPolicy,
  sessionPolicy,
  shouldTouch,
} from '../domain/session.js'
import { generateToken, hashToken } from './secure-token.js'
import { SESSION_REPOSITORY, type SessionRepository } from './session.repository.js'

export interface IssuedSession {
  token: string
  expiresAt: Date
}

@Injectable()
export class SessionService {
  private readonly policy: SessionPolicy

  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    this.policy = sessionPolicy(config.SESSION_IDLE_HOURS, config.SESSION_ABSOLUTE_HOURS)
  }

  async issue(
    userId: string,
    meta: { userAgent: string | null; ip: string | null },
    now = new Date(),
  ): Promise<IssuedSession> {
    const token = generateToken()
    const times = newSessionTimes(this.policy, now)
    await this.sessions.create({ userId, tokenHash: hashToken(token), ...times, ...meta })
    return { token, expiresAt: times.expiresAt }
  }

  async resolve(
    token: string,
    passive: boolean,
    now = new Date(),
  ): Promise<{ sessionId: string; userId: string } | null> {
    const session = await this.sessions.findByTokenHash(hashToken(token))
    if (!session || !isSessionValid(this.policy, session, now)) return null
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
