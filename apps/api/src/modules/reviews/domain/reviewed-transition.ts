import { DomainError } from '../../../shared/errors/domain-error.js'

/** 검토 워크플로를 쓰는 영역: 영역 화면(표지) 밖의 직접 전이는 거부한다. 허용 전이 자체는 산출물 커널 전이표가 본다 */
export function checkReviewedTransition(inside: boolean, noun: string): void {
  if (!inside) throw new DomainError('forbidden', `${noun} 상태는 ${noun} 화면에서만 바꿀 수 있음`)
}
