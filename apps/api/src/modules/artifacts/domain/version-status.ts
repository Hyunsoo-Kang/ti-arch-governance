export const VERSION_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'waived',
  'superseded',
  'deprecated',
] as const
export type VersionStatus = (typeof VERSION_STATUSES)[number]

export const OPEN_STATUSES: readonly VersionStatus[] = ['draft', 'in_review', 'rejected']
export const EDITABLE_STATUSES: readonly VersionStatus[] = ['draft', 'rejected']
export const APPROVING_STATUSES: readonly VersionStatus[] = ['approved', 'waived']
export const SYSTEM_STATUSES: readonly VersionStatus[] = ['superseded', 'deprecated']

/**
 * 사람이 일으키는 버전 상태 전이표 — 모든 산출물 종류가 이 한 표를 쓴다. 대체·폐기(SYSTEM_STATUSES)는
 * 승인·폐기 처리가 직접 정하므로 표에 없다. waived는 예외 승인 확정(006 C10, 프로필 approvedStatus가 고름).
 */
const TRANSITIONS: Partial<Record<VersionStatus, readonly VersionStatus[]>> = {
  draft: ['in_review'],
  in_review: ['draft', 'approved', 'waived', 'rejected'],
  rejected: ['draft', 'in_review'],
}

export function canTransition(from: VersionStatus, to: VersionStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false
}

const OPEN: ReadonlySet<string> = new Set(OPEN_STATUSES)
const EDITABLE: ReadonlySet<string> = new Set(EDITABLE_STATUSES)

export interface VersionState {
  readonly status: string
  readonly approvedAt: Date | null
}

export function isOpen(status: VersionStatus): boolean {
  return OPEN.has(status)
}

export function isOpenVersion(version: VersionState): boolean {
  return OPEN.has(version.status) && !version.approvedAt
}

export function isEditableVersion(version: VersionState): boolean {
  return EDITABLE.has(version.status) && !version.approvedAt
}
