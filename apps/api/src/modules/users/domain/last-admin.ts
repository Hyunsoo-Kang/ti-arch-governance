import { DomainError } from '../../../shared/errors/domain-error.js'

export function ensureAdminRemains(activeAdminIds: readonly string[], losingUserId: string): void {
  if (activeAdminIds.every((id) => id === losingUserId)) throw new DomainError('last-admin', '마지막 관리자')
}
