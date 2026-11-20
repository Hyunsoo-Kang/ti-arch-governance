import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { InboxService } from '../../inbox/index.js'
import { describeGrant, ensureNotDuplicate, normalizeGrant } from '../domain/role-assignment.js'
import { ROLE_REQUEST, userLink } from './role-request.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'
import { type RoleAssignmentView, toUserDetail } from './user-view.js'

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

@Injectable()
export class GrantRoleHandler {
  constructor(
    @Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(
    actor: Subject,
    userId: string,
    input: Parameters<typeof normalizeGrant>[0],
  ): Promise<RoleAssignmentView> {
    requireAdmin(actor, 'users.manage')
    const grant = normalizeGrant(input)
    try {
      return await this.db.transaction(async () => {
        if (!(await this.users.find(userId))) throw new DomainError('not-found', '사용자 없음')
        const active = await this.users.activeAssignments(userId)
        ensureNotDuplicate(active, grant)
        const id = await this.users.addAssignment(userId, grant, actor.userId)
        await this.audit.record({
          action: 'role.granted',
          targetType: 'user',
          targetId: userId,
          before: { roles: active.map(describeGrant) },
          after: { roles: [...active.map(describeGrant), describeGrant(grant)] },
        })
        await this.inbox.completeWorkItems({ kind: ROLE_REQUEST, link: userLink(userId) })
        const user = await this.users.find(userId)
        const view = user && toUserDetail(user).roles.find((r) => r.id === id)
        if (!view) throw new DomainError('not-found', '부여 직후 조회 실패')
        return view
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw new DomainError('role-duplicate', '동시 부여')
      throw error
    }
  }
}
