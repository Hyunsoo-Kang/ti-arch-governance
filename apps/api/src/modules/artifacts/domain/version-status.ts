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
export const APPROVING_STATUSES: readonly VersionStatus[] = ['approved', 'waived']
export const SYSTEM_STATUSES: readonly VersionStatus[] = ['superseded', 'deprecated']

export function isOpen(status: VersionStatus): boolean {
  return OPEN_STATUSES.includes(status)
}
