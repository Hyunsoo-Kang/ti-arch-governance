import type { Database } from '../../../shared/prisma/transaction.js'
import type { ActionStatus } from '../domain/action.js'
import type { Grade } from '../domain/score.js'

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
} as const

type Prisma = Database['client']
export type AssessmentSource = NonNullable<Awaited<ReturnType<Prisma['artifact']['findFirst']>>> & {
  code: string
  divisions: { division: { code: string } }[]
  versions: {
    id: string
    versionNo: number
    status: string
    title: string
    approvedAt: Date | null
    needsReviewSince: Date | null
    updatedAt: Date
    participants: { userId: string }[]
    complianceVersion: {
      selfSubmittedAt: Date | null
      rate: number | null
      grade: Grade | null
      lineVersionId: string
      approvedAt: Date | null
    } | null
  }[]
  complianceAssessment: {
    artifactId: string
    systemId: string
    discardedAt: Date | null
    assessorId: string
    selfCheckerId: string | null
    system: { id: string; name: string; mergedInto: { id: string; name: string } | null }
    campaign: { id: string; name: string; dueOn: Date } | null
    actions: { status: ActionStatus; dueOn: Date }[]
    exceptions: { versionId: string }[]
  } | null
}
