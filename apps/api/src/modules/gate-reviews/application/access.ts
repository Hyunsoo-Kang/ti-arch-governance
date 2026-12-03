import {
  authorize,
  type DivisionCode,
  hasRole,
  isDivisionArchitect,
  seesReviewProgressOnly,
  type Subject,
} from '../../../shared/authz/index.js'

export { isDivisionArchitect, seesDivision } from '../../../shared/authz/index.js'

/**
 * 리뷰 접근 규칙(005 FR-006·FR-006a·FR-031). 리뷰 범위는 시스템 소속 부문 하나다.
 */

/** 리뷰를 만들고 결재를 요청할 수 있는 사람: 그 부문 수행팀·아키텍트(전사 공통은 아키텍트) */
export function canCreateReview(actor: Subject, division: DivisionCode): boolean {
  return authorize(actor, 'artifact.write', {
    type: 'REV',
    architectArea: null,
    divisionCodes: [division],
    authorId: actor.userId,
    ownerId: actor.userId,
    participantIds: [],
    approved: false,
  })
}

/** 그 부문에서 영업 역할만 가진 사용자: 진행 상태만 본다(FR-031, research R8) */
export function seesProgressOnly(actor: Subject, division: DivisionCode): boolean {
  return seesReviewProgressOnly(actor, [division])
}

/** 회차 이름 변경·종료: 시스템 부문 아키텍트·플랫폼 관리자 */
export function canManageCycle(actor: Subject, division: DivisionCode): boolean {
  return actor.active && (hasRole(actor, 'admin') || isDivisionArchitect(actor, division))
}

/** 반출(FR-038): 아키텍트·관리자 */
export function canExportReview(actor: Subject): boolean {
  return actor.active && (hasRole(actor, 'admin') || hasRole(actor, 'architect'))
}
