import { webLinks } from '@tig/rules'
/** 할 일·알림 종류(research C18). 검토 공통 종류는 CMP 프로필의 kinds로 쓴다 */
export const CMP_REVIEW = 'cmp_review'
export const CMP_DEPRECATION_REVIEW = 'cmp_deprecation_review'
export const CMP_STAGE_TURN = 'cmp_stage_turn'
export const CMP_REJECTED = 'cmp_rejected'
export const CMP_APPROVED = 'cmp_approved'
export const CMP_REVIEWER_NEEDED = 'cmp_reviewer_needed'

export const CMP_ASSIGNED = 'cmp_assigned'
export const CMP_SELF_SUBMITTED = 'cmp_self_submitted'
export const CMP_SELF_RETURNED = 'cmp_self_returned'
export const CMP_DUE = 'cmp_due'
export const CMP_STALE = 'cmp_stale'
export const CMP_ACTION_ASSIGNED = 'cmp_action_assigned'
export const CMP_ACTION_DUE = 'cmp_action_due'
export const CMP_ACTION_RESOLVED = 'cmp_action_resolved'
export const CMP_ACTION_REOPENED = 'cmp_action_reopened'
export const CMP_EXCEPTION_EXPIRING = 'cmp_exception_expiring'
export const CMP_EXCEPTION_EXPIRED = 'cmp_exception_expired'
export const CMP_TEMPLATE_GROUND_CHANGED = 'cmp_template_ground_changed'

export const assessmentLink = (code: string): string => webLinks.artifact('CMP', code)
