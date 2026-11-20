import type { CookieOptions, Request, Response } from 'express'
import { CHALLENGE_TTL_MS } from '../domain/verification-code.js'

export const CHALLENGE_COOKIE = 'tig_challenge'

function options(): CookieOptions {
  const env = process.env['NODE_ENV']
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth',
    secure: env !== 'development' && env !== 'test',
  }
}

export function readChallenge(req: Request): string | null {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[CHALLENGE_COOKIE]
  return typeof value === 'string' ? value : null
}

export function setChallengeCookie(res: Response, challenge: string): void {
  res.cookie(CHALLENGE_COOKIE, challenge, { ...options(), maxAge: CHALLENGE_TTL_MS })
}

export function clearChallengeCookie(res: Response): void {
  res.clearCookie(CHALLENGE_COOKIE, options())
}
