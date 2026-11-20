export const CODE_TTL_MS = 10 * 60 * 1000
export const EMERGENCY_TTL_MS = 30 * 60 * 1000
export const MAX_ATTEMPTS = 5
export const CHALLENGE_TTL_MS = 30 * 60 * 1000

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const LIMITS = { emailPerMinute: 1, emailPerHour: 5, ipPerHour: 20 } as const

export type CodePurpose = 'signup' | 'login'
export type CodeChannel = 'email' | 'sms'

export interface CodeState {
  expiresAt: Date
  attempts: number
  consumedAt: Date | null
  invalidatedAt: Date | null
}

export interface SendCounts {
  emailLastMinute: number
  emailLastHour: number
  ipLastHour: number
  oldestEmailInHour: Date | null
  oldestIpInHour: Date | null
}

export type SendDecision = { ok: true } | { ok: false; retryAfterSeconds: number }

export function newCodeExpiry(now: Date): Date {
  return new Date(now.getTime() + CODE_TTL_MS)
}

export type CodeRejection = 'used' | 'locked' | 'expired'

export function rejectionOf(code: CodeState, now: Date): CodeRejection | null {
  if (code.consumedAt || code.invalidatedAt) return 'used'
  if (code.attempts >= MAX_ATTEMPTS) return 'locked'
  if (now >= code.expiresAt) return 'expired'
  return null
}

export function isUsable(code: CodeState, now: Date): boolean {
  return rejectionOf(code, now) === null
}

function untilHourPasses(oldest: Date | null, now: Date): number {
  if (!oldest) return HOUR_MS / 1000
  return Math.max(1, Math.ceil((oldest.getTime() + HOUR_MS - now.getTime()) / 1000))
}

export function checkSendLimits(counts: SendCounts, now: Date): SendDecision {
  if (counts.emailLastMinute >= LIMITS.emailPerMinute)
    return { ok: false, retryAfterSeconds: MINUTE_MS / 1000 }
  if (counts.emailLastHour >= LIMITS.emailPerHour) {
    return { ok: false, retryAfterSeconds: untilHourPasses(counts.oldestEmailInHour, now) }
  }
  if (counts.ipLastHour >= LIMITS.ipPerHour) {
    return { ok: false, retryAfterSeconds: untilHourPasses(counts.oldestIpInHour, now) }
  }
  return { ok: true }
}

export function emergencyReset(now: Date): { attempts: number; expiresAt: Date } {
  return { attempts: 0, expiresAt: new Date(now.getTime() + EMERGENCY_TTL_MS) }
}
