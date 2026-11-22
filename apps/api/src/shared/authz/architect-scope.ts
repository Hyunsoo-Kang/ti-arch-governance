import type { ArchitectArea, DivisionCode, Subject } from './subject.js'

function architectDivisions(subject: Subject, area: ArchitectArea): DivisionCode[] {
  if (!subject.active) return []
  return subject.assignments.flatMap((a) =>
    a.role === 'architect' && a.architectArea === area && a.divisionCode ? [a.divisionCode] : [],
  )
}

export function areasOf(subject: Subject): ArchitectArea[] {
  if (!subject.active) return []
  return [
    ...new Set(
      subject.assignments.flatMap((a) =>
        a.role === 'architect' && a.architectArea ? [a.architectArea] : [],
      ),
    ),
  ]
}

/** 영역 문서(원칙·기준선)의 편집·검토 범위: 그 영역 아키텍트 역할을 문서 부문 중 하나에서 가진다 */
export function canEditAreaDocument(
  subject: Subject,
  area: ArchitectArea,
  divisions: readonly DivisionCode[],
): boolean {
  const own = architectDivisions(subject, area)
  return divisions.some((d) => own.includes(d))
}

export function writableScopes(
  subject: Subject,
  area: ArchitectArea,
): { common: boolean; divisions: DivisionCode[] } {
  const own = architectDivisions(subject, area)
  return { common: own.includes('COMMON'), divisions: own.filter((d) => d !== 'COMMON') }
}

export function forbiddenScopeChanges(
  subject: Subject,
  area: ArchitectArea,
  before: readonly DivisionCode[],
  after: readonly DivisionCode[],
): DivisionCode[] {
  const own = architectDivisions(subject, area)
  const changed = [...after.filter((d) => !before.includes(d)), ...before.filter((d) => !after.includes(d))]
  return changed.filter((d) => !own.includes(d))
}
