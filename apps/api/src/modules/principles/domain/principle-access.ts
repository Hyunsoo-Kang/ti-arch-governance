import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'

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

export function canEditPrinciple(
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
