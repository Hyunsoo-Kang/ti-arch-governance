import type { Prisma } from '../../../generated/prisma/client.js'
import { authorize, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { type ArtifactSummaryView, projectRefOf, projectSelect } from './artifact-views.js'

export const summaryInclude = {
  divisions: {
    select: { division: { select: { id: true, code: true, name: true, sortOrder: true } } },
    orderBy: { division: { sortOrder: 'asc' } },
  },
  terms: {
    select: {
      term: { select: { id: true, scheme: true, code: true, label: true, active: true, sortOrder: true } },
    },
  },
  tags: { select: { tag: { select: { id: true, name: true } } } },
  project: { select: projectSelect },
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
      divisionCodes: row.divisions.map((d) => d.division.code as DivisionCode),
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
    architectArea: row.architectArea,
    terms: row.terms
      .map((t) => t.term)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ sortOrder: _s, ...term }) => term),
    tags: row.tags.map((t) => t.tag).sort((a, b) => a.name.localeCompare(b.name)),
    divisions: row.divisions.map(({ division: d }) => ({
      id: d.id,
      code: d.code as DivisionCode,
      name: d.name,
    })),
    project: projectRefOf(row.project),
    title: shown.title,
    status: shown.status,
    needsReview: shown.needsReviewSince !== null,
    latestVersionNo: shown.versionNo,
    approvedVersionNo: approvedVisible ? row.approvedVersionNo : null,
    updatedAt: row.updatedAt.toISOString(),
  }
}
