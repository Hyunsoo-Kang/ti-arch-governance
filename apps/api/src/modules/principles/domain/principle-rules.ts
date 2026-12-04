import { DomainError } from '../../../shared/errors/domain-error.js'

/**
 * 원칙 상태는 원칙 화면(표지) 안에서만 바꾸고, 원칙엔 예외 승인(waived)이 없다.
 * 그 밖의 허용 전이는 산출물 커널 전이표가 본다.
 */
export function checkPrincipleTransition(to: string, inside: boolean): void {
  if (!inside) throw new DomainError('forbidden', '원칙 상태는 원칙 화면에서만 바꿀 수 있음')
  if (to === 'waived') throw new DomainError('conflict', '원칙은 예외 승인할 수 없음')
}
