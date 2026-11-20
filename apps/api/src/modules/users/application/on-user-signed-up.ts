import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { InboxService } from '../../inbox/index.js'
import { ROLE_REQUEST, userLink } from './role-request.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'

@Injectable()
export class OnUserSignedUp implements OnModuleInit {
  constructor(
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
  ) {}

  onModuleInit(): void {
    this.events.on('user.signed_up', (event) => this.requestRole(event))
  }

  private async requestRole(event: { userId: string; email: string; name: string }): Promise<void> {
    if ((await this.users.activeAssignments(event.userId)).length > 0) return
    for (const adminId of await this.users.activeAdminIds()) {
      await this.inbox.assign({
        assigneeId: adminId,
        kind: ROLE_REQUEST,
        reason: `${event.name}(${event.email}) 역할 부여 요청`,
        title: `${event.name}님이 역할 부여를 기다리고 있습니다`,
        link: userLink(event.userId),
      })
    }
  }
}
