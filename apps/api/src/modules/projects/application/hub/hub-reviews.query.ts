import { isOpenFinding } from '../../../gate-reviews/index.js'
import type { Subject } from '../../../../shared/authz/index.js'
import type { Database } from '../../../../shared/prisma/transaction.js'
import { isoDay } from '../../../../shared/time/date.js'
import type { HubReview } from './hub-data.js'
import { firstDivision, shownVersion } from './progress-access.js'

async function reviewRows(db: Database, projectIds: readonly string[]) {
  return db.client.artifact.findMany({
    where: { type: 'REV', projectId: { in: [...projectIds] }, review: { discardedAt: null } },
    select: {
      code: true,
      authorId: true,
      ownerId: true,
      projectId: true,
      approvedVersionNo: true,
      createdAt: true,
      divisions: { select: { division: { select: { code: true } } } },
      versions: {
        orderBy: { versionNo: 'asc' },
        select: {
          versionNo: true,
          status: true,
          title: true,
          approvedAt: true,
          participants: { select: { userId: true } },
        },
      },
      review: {
        select: {
          gateId: true,
          result: true,
          resultAt: true,
          discardedAt: true,
          system: { select: { id: true, name: true } },
          findings: {
            select: { no: true, title: true, severity: true, status: true, dueOn: true },
            orderBy: { no: 'asc' },
          },
        },
      },
    },
  })
}
type ReviewRow = Awaited<ReturnType<typeof reviewRows>>[number]

function toHubReview(actor: Subject, row: ReviewRow): HubReview | null {
  const review = row.review
  if (!review || !row.projectId) return null
  const shown = shownVersion(actor, 'REV', {
    authorId: row.authorId,
    ownerId: row.ownerId,
    division: firstDivision(row.divisions),
    versions: row.versions,
    discarded: review.discardedAt !== null,
  })
  if (!shown) return null
  const { version, progressOnly } = shown
  return {
    projectId: row.projectId,
    code: row.code,
    title: version.title,
    gateId: review.gateId,
    system: review.system,
    status: version.status,
    approved: row.approvedVersionNo !== null,
    result: review.result,
    resultAt: review.resultAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    progressOnly,
    findings: review.findings.map((f) => ({
      ref: `${row.code} #${f.no}`,
      title: progressOnly ? null : f.title,
      severity: f.severity,
      status: f.status,
      open: isOpenFinding(f.status),
      dueOn: isoDay(f.dueOn),
    })),
  }
}

export async function loadHubReviews(
  db: Database,
  actor: Subject,
  projectIds: readonly string[],
): Promise<HubReview[]> {
  return (await reviewRows(db, projectIds)).flatMap((row) => toHubReview(actor, row) ?? [])
}
