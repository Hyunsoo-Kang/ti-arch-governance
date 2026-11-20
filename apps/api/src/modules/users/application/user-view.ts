import type { Prisma } from '../../../generated/prisma/client.js'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'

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

export const userViewInclude = {
  team: { include: { orgUnit: true } },
  assignments: {
    where: { revokedAt: null },
    include: { division: true },
    orderBy: { grantedAt: 'asc' },
  },
} as const satisfies Prisma.UserInclude

export type UserWithView = Prisma.UserGetPayload<{ include: typeof userViewInclude }>

export function toUserDetail(user: UserWithView): UserDetailView {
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

export function toUserSummary(user: UserWithView): UserSummaryView {
  const detail: Partial<UserDetailView> & UserSummaryView = toUserDetail(user)
  delete detail.roles
  return detail
}

export function subjectOf(user: UserWithView): Subject {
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
