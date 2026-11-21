import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ensureAdminRemains } from '../domain/last-admin.js'
import { describeGrant } from '../domain/role-assignment.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'

declare module '../../../shared/events/in-process-dispatcher.js' {
  interface DomainEventMap {
    'user.role_revoked': { userId: string }
  }
}

@Injectable()
export class RevokeRoleHandler {
  constructor(
    @Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(actor: Subject, userId: string, assignmentId: string): Promise<void> {
    requireAdmin(actor, 'users.manage')
    await this.db.transaction(async () => {
      const active = await this.users.activeAssignments(userId)
      const target = active.find((a) => a.id === assignmentId)
      if (!target) throw new DomainError('not-found', '활성 부여 없음')
      if (target.role === 'admin') {
        ensureAdminRemains(await this.users.lockActiveAdmins(), userId)
      }
      await this.users.revokeAssignment(assignmentId, actor.userId, new Date())
      await this.audit.record({
        action: 'role.revoked',
        targetType: 'user',
        targetId: userId,
        before: { roles: active.map(describeGrant) },
        after: { roles: active.filter((a) => a.id !== assignmentId).map(describeGrant) },
      })
      await this.events.emit('user.role_revoked', { userId })
    })
  }
}
