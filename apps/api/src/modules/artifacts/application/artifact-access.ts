import {
  type ArtifactAction,
  type ArtifactResource,
  authorize,
  type Subject,
} from '../../../shared/authz/index.js'
import type { Database } from '../../../shared/prisma/transaction.js'
import type { AuditRecorder } from '../../audit/index.js'
import type { ArtifactState, VersionState } from '../domain/artifact.js'

export function resourceOf(
  artifact: Readonly<ArtifactState>,
  version: Readonly<VersionState> | null,
): ArtifactResource {
  return {
    type: artifact.type,
    architectArea: artifact.architectArea,
    divisionCodes: artifact.divisionCodes,
    authorId: artifact.authorId,
    ownerId: artifact.ownerId,
    participantIds: version?.participantIds ?? [],
    approved: Boolean(version?.approvedAt),
  }
}

export function can(subject: Subject, action: ArtifactAction, resource: ArtifactResource): boolean {
  return authorize(subject, action, resource)
}

export function recordDenial(
  db: Database,
  audit: AuditRecorder,
  code: string,
  versionNo: number | null,
): Promise<void> {
  return db.detached(() =>
    audit.record({
      action: 'artifact.access_denied',
      targetType: 'artifact',
      targetId: code,
      after: { versionNo },
    }),
  )
}
