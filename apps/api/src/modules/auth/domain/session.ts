export const SESSION_TOUCH_INTERVAL_MS = 60 * 1000

const HOUR_MS = 60 * 60 * 1000

export interface SessionPolicy {
  idleMs: number
  absoluteMs: number
}

export function sessionPolicy(idleHours: number, absoluteHours: number): SessionPolicy {
  return { idleMs: idleHours * HOUR_MS, absoluteMs: absoluteHours * HOUR_MS }
}

export interface SessionTimes {
  expiresAt: Date
  lastSeenAt: Date
  revokedAt: Date | null
}

export function newSessionTimes(policy: SessionPolicy, now: Date): { expiresAt: Date; lastSeenAt: Date } {
  return { expiresAt: new Date(now.getTime() + policy.absoluteMs), lastSeenAt: now }
}

export function isSessionValid(policy: SessionPolicy, session: SessionTimes, now: Date): boolean {
  if (session.revokedAt) return false
  if (now >= session.expiresAt) return false
  return now.getTime() - session.lastSeenAt.getTime() < policy.idleMs
}

export function shouldTouch(session: SessionTimes, now: Date, passive: boolean): boolean {
  if (passive) return false
  return now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS
}
