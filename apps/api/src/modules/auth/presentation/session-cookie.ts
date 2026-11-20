import type { CookieOptions, Response } from 'express'
import { SESSION_COOKIE } from '../../../shared/http/openapi.js'

export { SESSION_COOKIE }

function baseOptions(): CookieOptions {
  const env = process.env['NODE_ENV']
  return { httpOnly: true, sameSite: 'lax', path: '/', secure: env !== 'development' && env !== 'test' }
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE, token, { ...baseOptions(), expires: expiresAt })
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, baseOptions())
}
