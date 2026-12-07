import { userRef, type UserRefView, type VersionStatus } from '../../artifacts/index.js'
import type { ReviewRequestRow } from './review.repository.js'

export interface VersionHistoryView {
  versionNo: number
  status: VersionStatus
  author: UserRefView
  approvedBy: UserRefView[]
  approvedAt: string | null
  rejectionReasons: string[]
  createdAt: string
}

interface HistoryVersion {
  id: string
  versionNo: number
  status: VersionStatus
  createdBy: string
  approvedAt: Date | null
  createdAt: Date
}

/**
 * 버전 이력 한 줄: 승인자는 승인된 승인 요청에서, 반려 사유는 그 버전의 모든 승인 요청에서 모은다.
 * 원칙·기준선·ADR 이력 화면이 같은 검토 규칙을 보여 주므로 검토 커널에 둔다.
 */
export function versionHistoryOf(
  version: HistoryVersion,
  requests: readonly ReviewRequestRow[],
  users: Parameters<typeof userRef>[0],
): VersionHistoryView {
  const mine = requests.filter((r) => r.versionId === version.id && r.kind === 'approve')
  const approvedRequest = mine.find((r) => r.status === 'approved')
  return {
    versionNo: version.versionNo,
    status: version.status,
    author: userRef(users, version.createdBy),
    approvedBy: (approvedRequest?.reviewers ?? [])
      .filter((r) => r.decision === 'approved')
      .map((r) => userRef(users, r.userId)),
    approvedAt: version.approvedAt?.toISOString() ?? null,
    rejectionReasons: mine.flatMap((r) =>
      r.reviewers.flatMap((x) => (x.decision === 'rejected' && x.comment ? [x.comment] : [])),
    ),
    createdAt: version.createdAt.toISOString(),
  }
}
