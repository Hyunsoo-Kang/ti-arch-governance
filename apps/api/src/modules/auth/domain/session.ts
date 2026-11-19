export const SESSION_IDLE_MS = 2 * 60 * 60 * 1000
export const SESSION_ABSOLUTE_MS = 12 * 60 * 60 * 1000
export const SESSION_TOUCH_INTERVAL_MS = 60 * 1000

export interface SessionTimes {
  expiresAt: Date
  lastSeenAt: Date
  revokedAt: Date | null
}

export function newSessionTimes(now: Date): { expiresAt: Date; lastSeenAt: Date } {
  return { expiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS), lastSeenAt: now }
}

export function isSessionValid(session: SessionTimes, now: Date): boolean {
  if (session.revokedAt) return false
  if (now >= session.expiresAt) return false
  return now.getTime() - session.lastSeenAt.getTime() < SESSION_IDLE_MS
}

export function shouldTouch(session: SessionTimes, now: Date, passive: boolean): boolean {
  if (passive) return false
  return now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS
}
