import { isoDay } from '../../../shared/time/date.js'
import { userRef, type UserRefView } from '../../artifacts/index.js'
import type { ReviewRequestRow } from '../../reviews/index.js'
import { isOpenAction, remediated } from '../domain/action.js'
import { isCompletedStage, stageOf } from '../domain/stage.js'
import type { LineVersionRow } from '../infrastructure/prisma-template.repository.js'
import type { AssessmentSource } from './assessment-source.js'

export type StageDecision = 'approved' | 'rejected' | 'pending' | 'waiting'

export interface ProgressContext {
  lines: ReadonlyMap<string, LineVersionRow>
  requests: readonly ReviewRequestRow[]
  users: Map<string, UserRefView>
  today: string
  comments: boolean
}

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
    const decision: StageDecision =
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

/** 진행 모양 한 줄(AssessmentProgress). 최신 버전이나 평가 행이 없으면 null */
export function progressRow(s: AssessmentSource, ctx: ProgressContext) {
  const version = s.versions.at(-1)
  const a = s.complianceAssessment
  if (!version || !a) return null
  const approved = s.versions.find((v) => v.versionNo === s.approvedVersionNo)
  const line = version.complianceVersion ? ctx.lines.get(version.complianceVersion.lineVersionId) : undefined
  const last = ctx.requests.filter((r) => r.versionId === version.id && r.kind === 'approve').at(-1)
  const stages = stagesOf(line?.stages ?? [], last, ctx.users).map(({ comment, ...stage }) =>
    ctx.comments ? { ...stage, comment } : stage,
  )
  const stage = stageOf({
    discardedAt: a.discardedAt,
    artifact: { latestVersionNo: version.versionNo, versions: s.versions },
  })
  const done = isCompletedStage(stage) || approved !== undefined
  const system = a.system.mergedInto ?? a.system
  return {
    code: s.code,
    title: approved?.title ?? version.title,
    versionNo: version.versionNo,
    system: {
      id: system.id,
      name: system.name,
      division: s.divisions[0]?.division.code ?? '',
      originalName: a.system.mergedInto ? a.system.name : null,
    },
    campaign: a.campaign
      ? { id: a.campaign.id, name: a.campaign.name, dueOn: isoDay(a.campaign.dueOn) }
      : null,
    stage,
    currentStage: stages.find((st) => st.decision === 'pending')?.order ?? null,
    stageCount: stages.length,
    stages,
    rate: approved?.complianceVersion?.rate ?? null,
    grade: approved?.complianceVersion?.grade ?? null,
    exceptionCount: approved ? a.exceptions.filter((e) => e.versionId === approved.id).length : 0,
    needsReview: s.versions.some((v) => v.needsReviewSince !== null && v.approvedAt !== null),
    overdue: !done && a.campaign !== null && isoDay(a.campaign.dueOn) < ctx.today,
    actionCounts: {
      open: a.actions.filter((x) => isOpenAction(x.status)).length,
      total: a.actions.length,
    },
    actionsDone: remediated(a.actions.map((x) => x.status)),
    updatedAt: version.updatedAt.toISOString(),
  }
}
