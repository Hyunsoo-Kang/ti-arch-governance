import { sameSecret } from '../crypto/same-secret.js'
import { DomainError } from '../errors/domain-error.js'

/** Vercel Cron 요청은 세션 대신 `Authorization: Bearer CRON_SECRET`으로 인증한다. 비밀값이 없으면 모두 거부 */
export function assertCronAuthorized(header: string | undefined, secret: string | undefined): void {
  if (!secret || !header || !sameSecret(header, `Bearer ${secret}`))
    throw new DomainError('unauthenticated', 'cron 인증 실패')
}
