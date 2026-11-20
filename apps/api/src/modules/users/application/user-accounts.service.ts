import { Inject, Injectable } from '@nestjs/common'
import { AuditRecorder } from '../../audit/index.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import {
  type AccountSummary,
  type NewAccount,
  USER_ACCOUNTS_REPOSITORY,
  type UserAccountsRepository,
} from './user-accounts.repository.js'

declare module '../../../shared/events/in-process-dispatcher.js' {
  interface DomainEventMap {
    'user.signed_up': { userId: string; email: string; name: string }
  }
}

@Injectable()
export class UserAccounts {
  constructor(
    @Inject(USER_ACCOUNTS_REPOSITORY) private readonly accounts: UserAccountsRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(EventBus) private readonly events: EventBus,
  ) {}

  findByEmail(email: string): Promise<AccountSummary | null> {
    return this.accounts.findByEmail(email)
  }

  teamExists(code: string): Promise<boolean> {
    return this.accounts.teamExists(code)
  }

  async register(account: NewAccount, options: { bootstrapAdmin: boolean }): Promise<AccountSummary> {
    const user = await this.accounts.create(account)
    await this.audit.record({
      action: 'user.created',
      targetType: 'user',
      targetId: user.id,
      actorId: user.id,
      after: {
        name: account.name,
        teamCode: account.teamCode,
        jobTitle: account.jobTitle,
        phone: `****${account.phoneLast4}`,
      },
    })
    if (options.bootstrapAdmin) {
      await this.accounts.grantGlobalRole(user.id, 'admin', user.id)
      await this.audit.record({
        action: 'role.granted',
        targetType: 'user',
        targetId: user.id,
        actorId: user.id,
        after: { role: 'admin', reason: 'bootstrap' },
      })
    }
    await this.events.emit('user.signed_up', { userId: user.id, email: user.email, name: user.name })
    return user
  }
}
