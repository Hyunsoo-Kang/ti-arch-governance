import { DomainError } from '../errors/domain-error.js'

/** 낙관적 잠금 쓰기는 If-Match 없이 받지 않는다 — 빠지면 남의 변경을 모르고 덮어쓴다 */
export function requireIfMatch(ifMatch: string | undefined): string {
  if (!ifMatch) throw missingIfMatch()
  return ifMatch
}

/** 버전 ETag(`"3"`)를 잠금 번호로 읽는다. 숫자가 아니면 빠진 것과 같게 거부한다 */
export function lockOf(ifMatch: string | undefined): number {
  const lock = Number(requireIfMatch(ifMatch).replaceAll('"', ''))
  if (!Number.isInteger(lock)) throw missingIfMatch()
  return lock
}

function missingIfMatch(): DomainError {
  return new DomainError('validation', 'If-Match 헤더가 필요합니다', {
    errors: [{ field: 'If-Match', message: '필요합니다' }],
  })
}
