import {
  type ArchitectArea,
  areasOf,
  authorize,
  canEditAreaDocument,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'

export interface AdrSnapshot {
  authorId: string
  ownerId: string
  divisionCodes: readonly DivisionCode[]
}

/** 그 ADR의 영역·범위 아키텍트인가(검토 요청·넘겨받기·재검토 완료 자격) */
export function isAdrArchitect(
  actor: Subject,
  area: ArchitectArea,
  divisions: readonly DivisionCode[],
): boolean {
  return canEditAreaDocument(actor, area, divisions)
}

/**
 * 초안을 고칠 수 있는가: 영역·범위 아키텍트, 또는 그 ADR의 작성자·담당자이면서 부문 작성 권한(제안자)이 있는 사람.
 * 제안자는 아키텍트가 넘겨받은 뒤에도 작성자로서 계속 고칠 수 있다(ADR-0021).
 */
export function canEditAdr(actor: Subject, area: ArchitectArea, adr: AdrSnapshot): boolean {
  if (isAdrArchitect(actor, area, adr.divisionCodes)) return true
  const involved = adr.authorId === actor.userId || adr.ownerId === actor.userId
  return (
    involved &&
    authorize(actor, 'artifact.write', {
      type: 'ADR',
      architectArea: null,
      divisionCodes: adr.divisionCodes,
      authorId: adr.authorId,
      ownerId: adr.ownerId,
      participantIds: [],
      approved: false,
    })
  )
}

/** 제안자 역할(공통개발·수행팀)로 ADR을 만들 수 있는가 — 아키텍트 영역 밖 작성(ADR-0021) */
export function isProposer(actor: Subject): boolean {
  return actor.active && actor.assignments.some((a) => a.role === 'common_dev' || a.role === 'delivery')
}

/** ADR을 새로 만들 수 있는가: 아키텍트(초안) 또는 제안자(제안) */
export function canStartAdr(actor: Subject): boolean {
  return areasOf(actor).length > 0 || isProposer(actor)
}
