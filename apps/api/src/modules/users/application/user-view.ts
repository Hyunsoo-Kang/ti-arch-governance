import type { ArchitectArea, DivisionCode, Role, Subject } from '../../../shared/authz/index.js'

export interface DivisionView {
  id: string
  code: string
  name: string
}

export interface TeamView {
  code: string
  name: string
  orgUnit: { code: string; name: string }
}

export interface RoleAssignmentView {
  id: string
  role: string
  architectArea: string | null
  division: DivisionView | null
  grantedAt: string
}

export interface UserSummaryView {
  id: string
  email: string
  name: string
  status: 'active' | 'inactive'
  jobTitle: string | null
  phone: string
  team: TeamView
  unassigned: boolean
}

export interface UserDetailView extends UserSummaryView {
  roles: RoleAssignmentView[]
}

/**
 * 응용 계층이 다루는 사용자(헌장 설계 원칙 6). 저장소가 DB 행을 이 모양으로 바꿔 넘긴다 — 역할은 아직 회수되지 않은
 * 것만, 부여 순서대로.
 */
export interface UserRecord {
  id: string
  email: string
  name: string
  status: 'active' | 'inactive'
  jobTitle: string | null
  phoneLast4: string
  theme: 'light' | 'dark' | 'system'
  team: { code: string; name: string; orgUnit: { code: string; name: string } }
  assignments: {
    id: string
    role: Role
    architectArea: ArchitectArea | null
    division: DivisionView | null
    grantedAt: Date
  }[]
}

export function toUserDetail(user: UserRecord): UserDetailView {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    status: user.status,
    jobTitle: user.jobTitle,
    phone: `010-****-${user.phoneLast4}`,
    team: {
      code: user.team.code,
      name: user.team.name,
      orgUnit: { code: user.team.orgUnit.code, name: user.team.orgUnit.name },
    },
    unassigned: user.assignments.length === 0,
    roles: user.assignments.map((a) => ({
      id: a.id,
      role: a.role,
      architectArea: a.architectArea,
      division: a.division ? { id: a.division.id, code: a.division.code, name: a.division.name } : null,
      grantedAt: a.grantedAt.toISOString(),
    })),
  }
}

export function subjectOf(user: UserRecord): Subject {
  return {
    userId: user.id,
    active: user.status === 'active',
    assignments: user.assignments.map((a) => ({
      role: a.role,
      architectArea: a.architectArea,
      divisionCode: (a.division?.code ?? null) as DivisionCode | null,
    })),
  }
}
