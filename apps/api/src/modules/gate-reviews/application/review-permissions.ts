import { canExport } from '../../../shared/authz/index.js'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { EDITABLE_STATUSES, isOpenVersion, type VersionStatus } from '../../artifacts/index.js'
import { canCreateReview, isDivisionArchitect } from './access.js'

export interface ReviewPermissionContext {
  readonly actor: Subject
  readonly division: DivisionCode
  /** 편집 권한이 있고 리뷰가 살아 있음 */
  readonly editable: boolean
  readonly active: boolean
  readonly approved: boolean
  readonly approvedVersionNo: number | null
  readonly ownerId: string
  readonly latest: { versionNo: number; status: VersionStatus; approvedAt: Date | null } | undefined
  readonly approverIds: ReadonlySet<string>
  readonly myTurn: boolean
}

export function reviewPermissions(ctx: ReviewPermissionContext) {
  const { actor, division, editable, latest } = ctx
  const divisionArchitect = isDivisionArchitect(actor, division)
  const workingCopy = editable && latest !== undefined && EDITABLE_STATUSES.includes(latest.status)
  const approver = ctx.approverIds.has(actor.userId)
  return {
    edit: workingCopy,
    request: workingCopy,
    manageRequest: editable && latest?.status === 'in_review',
    decide: ctx.myTurn,
    addFinding: approver && (latest?.status === 'in_review' || ctx.approved),
    revise:
      ctx.approved &&
      latest?.versionNo === ctx.approvedVersionNo &&
      (divisionArchitect || canCreateReview(actor, division)),
    discard: !ctx.approved && ctx.active && divisionArchitect,
    clearNeedsReview: divisionArchitect,
    // 댓글(최신 버전): 확정 전 버전에만, 작성자·담당자·편집자·결재자·부문 아키텍트(REV 댓글 정책과 같음)
    comment:
      latest !== undefined &&
      isOpenVersion(latest) &&
      (editable || approver || ctx.ownerId === actor.userId || divisionArchitect),
    export: canExport(actor),
  }
}
