import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type DivisionCode, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'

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

export interface MeView {
  id: string
  email: string
  name: string
  status: 'active' | 'inactive'
  jobTitle: string | null
  phone: string
  team: TeamView
  unassigned: boolean
  roles: RoleAssignmentView[]
  theme: 'light' | 'dark' | 'system'
  permissions: string[]
}

export function permissionsOf(subject: Subject): string[] {
  const admin = (['users.manage', 'taxonomy.manage', 'audit.read'] as const).filter((a) =>
    authorizeAdmin(subject, a),
  )
  return [...admin]
}

@Injectable()
export class GetMeQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(userId: string): Promise<MeView> {
    const user = await this.db.client.user.findUnique({
      where: { id: userId },
      include: {
        team: { include: { orgUnit: true } },
        assignments: {
          where: { revokedAt: null },
          include: { division: true },
          orderBy: { grantedAt: 'asc' },
        },
      },
    })
    if (!user) throw new DomainError('unauthenticated', '사용자 없음')
    const subject: Subject = {
      userId,
      active: user.status === 'active',
      assignments: user.assignments.map((a) => ({
        role: a.role,
        architectArea: a.architectArea,
        divisionCode: (a.division?.code ?? null) as DivisionCode | null,
      })),
    }
    const division = (d: { id: string; code: string; name: string }): DivisionView => ({
      id: d.id,
      code: d.code,
      name: d.name,
    })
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
        division: a.division ? division(a.division) : null,
        grantedAt: a.grantedAt.toISOString(),
      })),
      theme: user.theme,
      permissions: permissionsOf(subject),
    }
  }
}
