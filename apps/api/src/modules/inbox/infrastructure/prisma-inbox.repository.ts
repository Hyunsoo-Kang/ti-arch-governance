import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { InboxRepository, NewNotification, NewWorkItem } from '../application/inbox.repository.js'

@Injectable()
export class PrismaInboxRepository implements InboxRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  addWorkItem(item: NewWorkItem): Promise<{ id: string }> {
    return this.db.client.workItem.create({ data: item, select: { id: true } })
  }

  async completeWorkItems(
    filter: { kind: string; sourceArtifactId?: string | null; assigneeId?: string; link?: string },
    at: Date,
  ): Promise<number> {
    const result = await this.db.client.workItem.updateMany({
      where: {
        kind: filter.kind,
        doneAt: null,
        ...(filter.sourceArtifactId !== undefined ? { sourceArtifactId: filter.sourceArtifactId } : {}),
        ...(filter.assigneeId ? { assigneeId: filter.assigneeId } : {}),
        ...(filter.link ? { notifications: { some: { link: filter.link } } } : {}),
      },
      data: { doneAt: at },
    })
    return result.count
  }

  addNotification(notification: NewNotification): Promise<{ id: string }> {
    return this.db.client.notification.create({ data: notification, select: { id: true } })
  }

  async markNotificationsRead(recipientId: string, ids: readonly string[] | null, at: Date): Promise<void> {
    await this.db.client.notification.updateMany({
      where: { recipientId, readAt: null, ...(ids ? { id: { in: [...ids] } } : {}) },
      data: { readAt: at },
    })
  }
}
