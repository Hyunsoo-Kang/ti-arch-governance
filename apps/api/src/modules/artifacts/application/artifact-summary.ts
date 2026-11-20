import type { Prisma } from '../../../generated/prisma/client.js'
import { authorize, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import type { ArtifactSummaryView } from './artifact-views.js'

export const summaryInclude = {
  division: { select: { id: true, code: true, name: true } },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      versionNo: true,
      status: true,
      title: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
    },
  },
} as const satisfies Prisma.ArtifactInclude

export type SummaryRow = Prisma.ArtifactGetPayload<{ include: typeof summaryInclude }>

export function summarizeArtifact(actor: Subject, row: SummaryRow): ArtifactSummaryView | null {
  const visible = row.versions.filter((v) =>
    authorize(actor, 'artifact.read', {
      type: row.type,
      architectArea: row.architectArea,
      divisionCode: row.division.code as DivisionCode,
      authorId: row.authorId,
      ownerId: row.ownerId,
      participantIds: v.participants.map((p) => p.userId),
      approved: v.approvedAt !== null,
    }),
  )
  const shown = visible.at(-1)
  if (!shown) return null
  const approvedVisible = visible.some((v) => v.versionNo === row.approvedVersionNo)
  return {
    code: row.code,
    type: row.type,
    division: { id: row.division.id, code: row.division.code as DivisionCode, name: row.division.name },
    title: shown.title,
    status: shown.status,
    needsReview: shown.needsReviewSince !== null,
    latestVersionNo: shown.versionNo,
    approvedVersionNo: approvedVisible ? row.approvedVersionNo : null,
    updatedAt: row.updatedAt.toISOString(),
  }
}
