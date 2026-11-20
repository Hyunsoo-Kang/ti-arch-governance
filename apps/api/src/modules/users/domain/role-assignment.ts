import {
  type ArchitectArea,
  type DivisionCode,
  GLOBAL_ROLES,
  type Role,
} from '../../../shared/authz/subject.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

export interface RoleGrant {
  role: Role
  architectArea: ArchitectArea | null
  divisionCode: DivisionCode | null
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

export function normalizeGrant(input: {
  role: Role
  architectArea?: ArchitectArea | null | undefined
  divisionCode?: DivisionCode | null | undefined
}): RoleGrant {
  const architectArea = input.architectArea ?? null
  const divisionCode = input.divisionCode ?? null
  if (input.role === 'architect' && !architectArea)
    throw invalid('architectArea', '아키텍트는 영역(AA·TA·DA)을 선택해야 합니다')
  if (input.role !== 'architect' && architectArea)
    throw invalid('architectArea', '영역은 아키텍트에만 지정합니다')
  const global = GLOBAL_ROLES.includes(input.role)
  if (global && divisionCode) throw invalid('divisionCode', '관리자·감사자는 사업부문을 지정하지 않습니다')
  if (!global && !divisionCode) throw invalid('divisionCode', '사업부문을 선택해야 합니다')
  return { role: input.role, architectArea, divisionCode }
}

export function sameGrant(a: RoleGrant, b: RoleGrant): boolean {
  return a.role === b.role && a.architectArea === b.architectArea && a.divisionCode === b.divisionCode
}

export function ensureNotDuplicate(active: readonly RoleGrant[], grant: RoleGrant): void {
  if (active.some((existing) => sameGrant(existing, grant)))
    throw new DomainError('role-duplicate', '이미 같은 역할이 있음')
}

export function describeGrant({ role, architectArea, divisionCode }: RoleGrant): RoleGrant {
  return { role, architectArea, divisionCode }
}
