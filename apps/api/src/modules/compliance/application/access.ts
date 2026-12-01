import {
  type DivisionCode,
  hasRole,
  seesReviewProgressOnly,
  type Subject,
} from '../../../shared/authz/index.js'
import { isDivisionArchitect } from '../domain/campaign.js'
import type { AssessmentRow } from '../infrastructure/prisma-assessment.repository.js'

export { isDivisionArchitect }

/**
 * 컴플라이언스 접근 규칙(FR-009·FR-010·FR-013·FR-041). 평가 범위는 시스템 소속 부문 하나다.
 */

/** 그 부문에서 영업 역할만 가진 사용자: 진행 모양(AssessmentProgress)만 본다(C15) */
export function seesProgressOnly(actor: Subject, division: DivisionCode): boolean {
  return seesReviewProgressOnly(actor, [division])
}

/** 부문 정보를 볼 수 있는지(현황판·시스템 화면). 전사 공통은 모든 로그인 사용자 */
export function seesDivision(actor: Subject, division: DivisionCode): boolean {
  if (!actor.active) return false
  if (hasRole(actor, 'admin') || hasRole(actor, 'auditor')) return true
  return division === 'COMMON' || actor.assignments.some((a) => a.divisionCode === division)
}

/** 자가 점검을 쓸 수 있는 사람: 자가 점검 담당, 없으면 평가 담당·같은 부문 아키텍트(FR-010·FR-014) */
export function canSelfCheck(actor: Subject, row: AssessmentRow, division: DivisionCode): boolean {
  if (!actor.active) return false
  return row.selfCheckerId ? row.selfCheckerId === actor.userId : isDivisionArchitect(actor, division)
}

/** 판정·결재 요청·시정 조치 만들기: 평가 담당과 같은 부문 아키텍트(FR-013) */
export function canJudge(actor: Subject, division: DivisionCode): boolean {
  return isDivisionArchitect(actor, division)
}

/** 담당 변경: 같은 부문 아키텍트·관리자(FR-009) */
export function canReassign(actor: Subject, division: DivisionCode): boolean {
  return actor.active && (hasRole(actor, 'admin') || isDivisionArchitect(actor, division))
}
