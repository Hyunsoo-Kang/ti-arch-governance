import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { subjectOf, toUserDetail, type UserDetailView, userViewInclude } from './user-view.js'

export type { DivisionView, RoleAssignmentView, TeamView } from './user-view.js'

export interface MeView extends UserDetailView {
  theme: 'light' | 'dark' | 'system'
  permissions: string[]
}

export function permissionsOf(subject: Subject): string[] {
  const admin = (['users.manage', 'taxonomy.manage', 'audit.read'] as const).filter((a) =>
    authorizeAdmin(subject, a),
  )
  const architect = subject.active && subject.assignments.some((a) => a.role === 'architect')
  return architect ? [...admin, 'principle.create', 'baseline.create'] : admin
}

@Injectable()
export class GetMeQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(userId: string): Promise<MeView> {
    const user = await this.db.client.user.findUnique({ where: { id: userId }, include: userViewInclude })
    if (!user) throw new DomainError('unauthenticated', '사용자 없음')
    return { ...toUserDetail(user), theme: user.theme, permissions: permissionsOf(subjectOf(user)) }
  }
}
