import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { INBOX_REPOSITORY, type InboxRepository } from './inbox.repository.js'

export interface AssignInput {
  assigneeId: string
  kind: string
  reason: string
  title: string
  link: string
  sourceArtifactId?: string | null
  dueAt?: Date | null
}

@Injectable()
export class InboxService {
  constructor(@Inject(INBOX_REPOSITORY) private readonly inbox: InboxRepository) {}

  async assign(input: AssignInput): Promise<{ workItemId: string }> {
    const workItem = await this.inbox.addWorkItem({
      assigneeId: input.assigneeId,
      kind: input.kind,
      reason: input.reason,
      sourceArtifactId: input.sourceArtifactId ?? null,
      dueAt: input.dueAt ?? null,
    })
    await this.inbox.addNotification({
      recipientId: input.assigneeId,
      kind: input.kind,
      title: input.title,
      link: input.link,
      workItemId: workItem.id,
    })
    return { workItemId: workItem.id }
  }

  notify(input: { recipientId: string; kind: string; title: string; link: string }): Promise<{ id: string }> {
    return this.inbox.addNotification({ ...input, workItemId: null })
  }

  completeWorkItems(filter: {
    kind: string
    sourceArtifactId?: string | null
    assigneeId?: string
    link?: string
  }): Promise<number> {
    return this.inbox.completeWorkItems(filter, new Date())
  }

  /** 내 알림 읽음 처리(ids 또는 all). 이미 읽은 알림·남의 알림은 건드리지 않는다 */
  async markRead(
    actor: Subject,
    input: { ids?: readonly string[] | undefined; all?: boolean | undefined },
  ): Promise<void> {
    if (!input.all && (!input.ids || input.ids.length === 0))
      throw new DomainError('validation', 'ids 또는 all이 필요합니다', {
        errors: [{ field: 'ids', message: 'ids 또는 all이 필요합니다' }],
      })
    await this.inbox.markNotificationsRead(actor.userId, input.all ? null : (input.ids ?? []), new Date())
  }
}
