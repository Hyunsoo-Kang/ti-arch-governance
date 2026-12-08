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

/**
 * 관리자는 모든 기능을 쓴다(2026-12-08 결정): 활성 관리자에게 모든 부문 × 모든 영역의 아키텍트 역할을 더해
 * 작성·검토·승인·부문 관리 검사가 한 규칙으로 열리게 한다. 사용자를 읽어 권한을 판정하는 곳(SubjectReader, 내 권한)에서
 * 쓰고, 화면에 보이는 역할 목록은 실제 부여한 역할 그대로 둔다.
 */
export function withAdminReach(subject: Subject): Subject {
  if (!subject.active || !hasRole(subject, 'admin')) return subject
  const has = (area: ArchitectArea, division: DivisionCode) =>
    subject.assignments.some(
      (a) => a.role === 'architect' && a.architectArea === area && a.divisionCode === division,
    )
  const extra = DIVISION_CODES.flatMap((divisionCode) =>
    ARCHITECT_AREAS.filter((area) => !has(area, divisionCode)).map((architectArea): Assignment => ({
      role: 'architect',
      architectArea,
      divisionCode,
    })),
  )
  return { ...subject, assignments: [...subject.assignments, ...extra] }
}
