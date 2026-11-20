import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { SessionService } from './session.service.js'

@Injectable()
export class OnUserDeactivated implements OnModuleInit {
  constructor(
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  onModuleInit(): void {
    this.events.on('user.deactivated', async ({ userId }) => {
      await this.sessions.revokeAllForUser(userId)
    })
  }
}
