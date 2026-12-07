import type { Prisma } from '../../../generated/prisma/client.js'

export const sourceSelect = {
  id: true,
  code: true,
  authorId: true,
  ownerId: true,
  approvedVersionNo: true,
  latestVersionNo: true,
  lifecycle: true,
  divisions: { select: { division: { select: { code: true } } } },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      id: true,
      versionNo: true,
      status: true,
      title: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
      complianceVersion: {
        select: {
          selfSubmittedAt: true,
          rate: true,
          grade: true,
          lineVersionId: true,
          approvedAt: true,
        },
      },
    },
  },
  complianceAssessment: {
    select: {
      artifactId: true,
      systemId: true,
      discardedAt: true,
      assessorId: true,
      selfCheckerId: true,
      system: { select: { id: true, name: true, mergedInto: { select: { id: true, name: true } } } },
      campaign: { select: { id: true, name: true, dueOn: true } },
      actions: { select: { status: true, dueOn: true } },
      exceptions: { select: { versionId: true } },
    },
  },
} as const satisfies Prisma.ArtifactSelect

/** 평가 목록·현황·대시보드가 함께 읽는 평가 원본 한 건. 모양은 sourceSelect가 정한다 */
export type AssessmentSource = Prisma.ArtifactGetPayload<{ select: typeof sourceSelect }>
