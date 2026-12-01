import { DomainError } from '../../../shared/errors/domain-error.js'
import type { VersionStatus } from './version-status.js'

export const REFERENCE_RELATIONS = [
  'grounds',
  'applies',
  'supersedes',
  'relates',
  'extends',
  'evidence',
] as const
export type ReferenceRelation = (typeof REFERENCE_RELATIONS)[number]

export interface ReferenceTarget {
  lifecycle: 'active' | 'deprecated'
  status: VersionStatus
}

export function isStale(target: ReferenceTarget): boolean {
  return target.lifecycle === 'deprecated' || target.status === 'superseded' || target.status === 'deprecated'
}

export function ensureReferenceable(target: ReferenceTarget): void {
  if (isStale(target)) throw new DomainError('invalid-reference', '폐기·대체된 대상은 참조할 수 없음')
}

export function ensureNoStaleReferences(targets: readonly ReferenceTarget[]): void {
  if (targets.some(isStale))
    throw new DomainError('invalid-reference', '폐기·대체된 대상을 참조하고 있어 승인할 수 없음')
}

export function needsReviewAfterApproval(pinnedVersionNo: number, approvedVersionNo: number): boolean {
  return pinnedVersionNo < approvedVersionNo
}
