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
