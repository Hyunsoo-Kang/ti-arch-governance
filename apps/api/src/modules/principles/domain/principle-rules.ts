import { DomainError } from '../../../shared/errors/domain-error.js'
export type VersionStatus =
  'draft' | 'in_review' | 'approved' | 'rejected' | 'waived' | 'superseded' | 'deprecated'

const ALLOWED: Partial<Record<VersionStatus, readonly VersionStatus[]>> = {
  draft: ['in_review'],
  in_review: ['draft', 'approved', 'rejected'],
  rejected: ['draft', 'in_review'],
}

export function checkPrincipleTransition(from: VersionStatus, to: VersionStatus, inside: boolean): void {
  if (!inside) throw new DomainError('forbidden', '원칙 상태는 원칙 화면에서만 바꿀 수 있음')
  if (to === 'deprecated') return
  if (!ALLOWED[from]?.includes(to)) throw new DomainError('conflict', `원칙은 ${from} → ${to}로 바꿀 수 없음`)
}
