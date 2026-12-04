import type { Prisma } from '../../../generated/prisma/client.js'
import type { UserRecord } from '../application/user-view.js'

export const userViewInclude = {
  team: { include: { orgUnit: true } },
  assignments: {
    where: { revokedAt: null },
    include: { division: true },
    orderBy: { grantedAt: 'asc' },
  },
} as const satisfies Prisma.UserInclude

type UserRow = Prisma.UserGetPayload<{ include: typeof userViewInclude }>

/** DB 행 → 응용 모델. 열·관계 이름이 바뀌어도 바뀌는 곳은 여기 하나다 */
export function userRecordOf(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    status: row.status,
    jobTitle: row.jobTitle,
    phoneLast4: row.phoneLast4,
    theme: row.theme,
    team: {
      code: row.team.code,
      name: row.team.name,
      orgUnit: { code: row.team.orgUnit.code, name: row.team.orgUnit.name },
    },
    assignments: row.assignments.map((a) => ({
      id: a.id,
      role: a.role,
      architectArea: a.architectArea,
      division: a.division ? { id: a.division.id, code: a.division.code, name: a.division.name } : null,
      grantedAt: a.grantedAt,
    })),
  }
}
