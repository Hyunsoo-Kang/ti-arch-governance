export const ROLES = ['admin', 'architect', 'common_dev', 'delivery', 'sales', 'auditor'] as const
export type Role = (typeof ROLES)[number]

export const ARCHITECT_AREAS = ['AA', 'TA', 'DA'] as const
export type ArchitectArea = (typeof ARCHITECT_AREAS)[number]

export const DIVISION_CODES = ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB'] as const
export type DivisionCode = (typeof DIVISION_CODES)[number]

export const GLOBAL_ROLES: readonly Role[] = ['admin', 'auditor']

export interface Assignment {
  role: Role
  architectArea: ArchitectArea | null
  divisionCode: DivisionCode | null
}

export interface Subject {
  userId: string
  active: boolean
  assignments: readonly Assignment[]
}

export function hasRole(subject: Subject, role: Role): boolean {
  return subject.assignments.some((a) => a.role === role)
}

export function isUnassigned(subject: Subject): boolean {
  return subject.assignments.length === 0
}
