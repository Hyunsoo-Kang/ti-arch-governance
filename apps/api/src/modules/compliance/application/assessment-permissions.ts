import { type DivisionCode, hasRole, type Subject } from '../../../shared/authz/index.js'
import type { AssessmentRow } from '../infrastructure/prisma-assessment.repository.js'
import { canJudge, canReassign, canSelfCheck, isDivisionArchitect } from './access.js'

export interface PermissionContext {
  division: DivisionCode
  assessment: AssessmentRow
  active: boolean
  editable: boolean
  latest: { versionNo: number; status: string } | undefined
  approved: boolean
  approvedVersionNo: number | null
  approverIds: ReadonlySet<string>
  pendingReviewerIds: ReadonlySet<string>
}

/** 상세 화면 권한(FR-042). 서버 명령도 같은 조건을 따로 강제한다 */
export function permissionsOf(actor: Subject, ctx: PermissionContext) {
  const { division, active, editable, latest, approved } = ctx
  const judge = canJudge(actor, division)
  return {
    selfCheck: editable && canSelfCheck(actor, ctx.assessment, division),
    judge: editable && judge,
    request: editable && judge,
    manageRequest: active && latest?.status === 'in_review' && judge,
    decide: ctx.pendingReviewerIds.has(actor.userId),
    addAction:
      active &&
      ((latest?.status === 'draft' && judge) ||
        (ctx.approverIds.has(actor.userId) && (latest?.status === 'in_review' || approved))),
    revise: active && approved && latest?.versionNo === ctx.approvedVersionNo && judge,
    discard: active && !approved && latest?.status !== 'in_review' && isDivisionArchitect(actor, division),
    reassign: active && canReassign(actor, division),
    clearNeedsReview: isDivisionArchitect(actor, division),
    export: actor.active && (hasRole(actor, 'admin') || hasRole(actor, 'architect')),
  }
}
