import { DomainError } from '../../../shared/errors/domain-error.js'

export type VersionStatus =
  'draft' | 'in_review' | 'approved' | 'rejected' | 'waived' | 'superseded' | 'deprecated'

const ALLOWED: Partial<Record<VersionStatus, readonly VersionStatus[]>> = {
  draft: ['in_review'],
  // waived: 예외 승인 확정(006 C10). 프로필의 approvedStatus가 고른다
  in_review: ['draft', 'approved', 'waived', 'rejected'],
  rejected: ['draft', 'in_review'],
}

/** 검토 워크플로를 쓰는 영역의 상태 전이 규칙. 영역 화면(표지) 밖의 직접 전이는 거부한다. */
export function checkReviewedTransition(
  from: VersionStatus,
  to: VersionStatus,
  inside: boolean,
  noun: string,
): void {
  if (!inside) throw new DomainError('forbidden', `${noun} 상태는 ${noun} 화면에서만 바꿀 수 있음`)
  if (to === 'deprecated') return
  if (!ALLOWED[from]?.includes(to))
    throw new DomainError('conflict', `${noun}은 ${from} → ${to}로 바꿀 수 없음`)
}
