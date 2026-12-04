import { isoDay } from '../../../shared/time/date.js'
import { projectRefOf, userRef, type UserRefView } from '../../artifacts/index.js'
import type { ReviewRequestRow } from '../../reviews/index.js'
import { type FindingStatus, isOpenStatus } from '../domain/finding.js'
import type { ReviewResult, Severity } from '../domain/result.js'

/** 진행 표시에 필요한 리뷰 한 건(목록·상세·게이트 현황 공용) */
export const progressInclude = {
  divisions: { select: { division: { select: { code: true } } } },
  // projectRefOf 입력 모양(산출물 커널이 정한 프로젝트 참조)
  project: {
    select: { id: true, code: true, name: true, status: true, division: { select: { code: true } } },
  },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      id: true,
      versionNo: true,
      status: true,
      title: true,
      body: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
    },
  },
  review: {
    select: {
      artifactId: true,
      result: true,
      discardedAt: true,
      system: { select: { id: true, name: true } },
      cycle: { select: { id: true, systemId: true, name: true, startsOn: true, endsOn: true, status: true } },
      gate: { select: { id: true, name: true } },
      findings: { select: { status: true, severity: true } },
    },
  },
} as const

export interface ProgressSource {
  id: string
  code: string
  authorId: string
  ownerId: string
  approvedVersionNo: number | null
  divisions: { division: { code: string } }[]
  project: {
    id: string
    code: string
    name: string
    status: 'active' | 'closed'
    division: { code: string }
  } | null
  versions: {
    id: string
    versionNo: number
    status: string
    title: string
    body: unknown
    approvedAt: Date | null
    needsReviewSince: Date | null
    updatedAt: Date
    participants: { userId: string }[]
  }[]
  review: {
    artifactId: string
    result: ReviewResult | null
    discardedAt: Date | null
    system: { id: string; name: string }
    cycle: {
      id: string
      systemId: string
      name: string
      startsOn: Date | null
      endsOn: Date | null
      status: 'open' | 'closed'
    }
    gate: { id: string; name: string }
    findings: { status: FindingStatus; severity: Severity }[]
  } | null
}

type Line = { stages: readonly { order: number; name: string; area: string | null }[] } | undefined
type ProgressVersion = ProgressSource['versions'][number]

export function stagesOf(
  stages: readonly { order: number; name: string; area: string | null }[],
  request: ReviewRequestRow | undefined,
  users: Map<string, UserRefView>,
) {
  const reviewers = request?.reviewers.filter((r) => r.stage !== null && !r.removedAt) ?? []
  const open = request?.status === 'open'
  const pending = reviewers.filter((r) => r.decision === 'pending').map((r) => r.stage ?? 0)
  const current = open && pending.length > 0 ? Math.min(...pending) : null
  return stages.map((stage) => {
    const r = reviewers.find((x) => x.stage === stage.order)
    const decision =
      r?.decision === 'approved' || r?.decision === 'rejected'
        ? r.decision
        : open && stage.order === current
          ? 'pending'
          : 'waiting'
    return {
      order: stage.order,
      name: stage.name,
      area: stage.area,
      reviewer: r ? userRef(users, r.userId) : null,
      decision,
      decidedAt: r?.decidedAt?.toISOString() ?? null,
      comment: r?.comment ?? null,
    }
  })
}

function openFindingCounts(findings: NonNullable<ProgressSource['review']>['findings']) {
  const open = findings.filter((f) => isOpenStatus(f.status))
  const count = (severity: Severity) => open.filter((f) => f.severity === severity).length
  return { high: count('high'), medium: count('medium'), low: count('low') }
}

export function progressRow(
  source: ProgressSource,
  version: ProgressVersion,
  review: NonNullable<ProgressSource['review']>,
  context: {
    line: Line
    request: ReviewRequestRow | undefined
    users: Map<string, UserRefView>
    comments: boolean
  },
) {
  const approved = source.versions.find((v) => v.versionNo === source.approvedVersionNo)
  const stages = stagesOf(context.line?.stages ?? [], context.request, context.users).map(
    ({ comment, ...stage }) => (context.comments ? { ...stage, comment } : stage),
  )
  return {
    code: source.code,
    title: approved?.title ?? version.title,
    versionNo: version.versionNo,
    system: {
      id: review.system.id,
      name: review.system.name,
      division: source.divisions[0]?.division.code ?? '',
    },
    cycle: {
      ...review.cycle,
      startsOn: isoDay(review.cycle.startsOn),
      endsOn: isoDay(review.cycle.endsOn),
    },
    gate: review.gate,
    project: projectRefOf(source.project),
    status: review.discardedAt ? 'discarded' : version.status,
    currentStage: stages.find((st) => st.decision === 'pending')?.order ?? null,
    stageCount: stages.length,
    stages,
    result: review.result,
    needsReview: source.versions.some((v) => v.needsReviewSince !== null && v.approvedAt !== null),
    findingCounts: { open: openFindingCounts(review.findings), total: review.findings.length },
    updatedAt: version.updatedAt.toISOString(),
  }
}
