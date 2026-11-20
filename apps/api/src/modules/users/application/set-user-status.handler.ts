import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ensureAdminRemains } from '../domain/last-admin.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'

declare module '../../../shared/events/in-process-dispatcher.js' {
  interface DomainEventMap {
    'user.deactivated': { userId: string }
  }
}

@Injectable()
export class SetUserStatusHandler {
  constructor(
    @Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(actor: Subject, userId: string, status: 'active' | 'inactive'): Promise<void> {
    requireAdmin(actor, 'users.manage')
    await this.db.transaction(async () => {
      const user = await this.users.find(userId)
      if (!user) throw new DomainError('not-found', '사용자 없음')
      if (user.status === status) return
      if (status === 'inactive' && user.assignments.some((a) => a.role === 'admin')) {
        ensureAdminRemains(await this.users.lockActiveAdmins(), userId)
      }
      await this.users.setStatus(userId, status)
      await this.audit.record({
        action: 'user.status_changed',
        targetType: 'user',
        targetId: userId,
        before: { status: user.status },
        after: { status },
      })
      if (status === 'inactive') await this.events.emit('user.deactivated', { userId })
    })
  }
}
