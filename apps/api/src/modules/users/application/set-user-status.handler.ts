import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ensureAdminRemains } from '../domain/last-admin.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'

@Injectable()
export class SetUserStatusHandler {
  constructor(
    @Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(Database) private readonly db: Database,
  ) {}

  /**
   * 비활성화는 항상 성공해야 한다(2026-12-07 결정). 상태·감사·세션 폐기는 한 트랜잭션으로 커밋하고, 검토 요청 정리는
   * 커밋 뒤에 한다 — 정리가 실패해도 비활성화는 남고, 실패한 요청은 정리 쪽이 관리자 할 일로 넘긴다.
   */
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
      if (status !== 'inactive') return
      // 세션 폐기는 비활성화와 같은 트랜잭션: 폐기하지 못하면 비활성화도 하지 않는다(끊기지 않은 세션이 남지 않게)
      await this.events.emit('user.deactivated', { userId })
      // 검토 요청 정리는 커밋 뒤(바깥 트랜잭션이 있으면 그것까지 커밋된 뒤)
      await this.db.afterCommit(() =>
        this.events.emit('user.access_reduced', { userId, cause: 'deactivated' }),
      )
    })
  }
}
