import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface WorkItemView {
  id: string
  kind: string
  reason: string
  source: string | null
  link: string | null
  dueAt: string | null
  doneAt: string | null
  createdAt: string
}

export interface NotificationView {
  id: string
  kind: string
  title: string
  link: string
  readAt: string | null
  createdAt: string
}

function checkCursor(cursor: string | undefined): void {
  if (cursor && !UUID.test(cursor)) throw new DomainError('validation', '잘못된 커서')
}

@Injectable()
export class ListInboxQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async workItems(
    actor: Subject,
    filter: {
      done: boolean
      divisionCode?: DivisionCode | undefined
      cursor?: string | undefined
      limit: number
    },
  ): Promise<{ items: WorkItemView[]; nextCursor: string | null }> {
    checkCursor(filter.cursor)
    let sourceIds: string[] | undefined
    if (filter.divisionCode) {
      const sources = await this.db.client.artifact.findMany({
        where: { divisions: { some: { division: { code: filter.divisionCode } } } },
        select: { id: true },
      })
      sourceIds = sources.map((s) => s.id)
    }
    const where: Prisma.WorkItemWhereInput = {
      assigneeId: actor.userId,
      doneAt: filter.done ? { not: null } : null,
      ...(sourceIds ? { sourceArtifactId: { in: sourceIds } } : {}),
      ...(filter.cursor ? { id: { lt: filter.cursor } } : {}),
    }
    const rows = await this.db.client.workItem.findMany({
      where,
      orderBy: { id: 'desc' },
      take: filter.limit + 1,
      include: { notifications: { select: { link: true }, take: 1 } },
    })
    const page = rows.slice(0, filter.limit)
    const sourceArtifacts = await this.db.client.artifact.findMany({
      where: { id: { in: page.flatMap((r) => (r.sourceArtifactId ? [r.sourceArtifactId] : [])) } },
      select: { id: true, code: true, latestVersionNo: true, approvedVersionNo: true },
    })
    const citations = new Map(
      sourceArtifacts.map((a) => [a.id, `${a.code}@v${a.approvedVersionNo ?? a.latestVersionNo}`]),
    )
    return {
      items: page.map((r) => ({
        id: r.id,
        kind: r.kind,
        reason: r.reason,
        source: r.sourceArtifactId ? (citations.get(r.sourceArtifactId) ?? null) : null,
        link: r.notifications[0]?.link ?? null,
        dueAt: r.dueAt?.toISOString() ?? null,
        doneAt: r.doneAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      nextCursor: rows.length > filter.limit ? (page.at(-1)?.id ?? null) : null,
    }
  }

  async notifications(
    actor: Subject,
    filter: { unread: boolean; cursor?: string | undefined; limit: number },
  ): Promise<{ items: NotificationView[]; unreadCount: number; nextCursor: string | null }> {
    checkCursor(filter.cursor)
    const mine = { recipientId: actor.userId }
    const [rows, unreadCount] = await Promise.all([
      this.db.client.notification.findMany({
        where: {
          ...mine,
          ...(filter.unread ? { readAt: null } : {}),
          ...(filter.cursor ? { id: { lt: filter.cursor } } : {}),
        },
        orderBy: { id: 'desc' },
        take: filter.limit + 1,
      }),
      this.db.client.notification.count({ where: { ...mine, readAt: null } }),
    ])
    const page = rows.slice(0, filter.limit)
    return {
      items: page.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        link: n.link,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
      })),
      unreadCount,
      nextCursor: rows.length > filter.limit ? (page.at(-1)?.id ?? null) : null,
    }
  }

  async markRead(
    actor: Subject,
    input: { ids?: string[] | undefined; all?: boolean | undefined },
  ): Promise<void> {
    if (!input.all && (!input.ids || input.ids.length === 0))
      throw new DomainError('validation', 'ids 또는 all이 필요합니다', {
        errors: [{ field: 'ids', message: 'ids 또는 all이 필요합니다' }],
      })
    await this.db.client.notification.updateMany({
      where: {
        recipientId: actor.userId,
        readAt: null,
        ...(input.all ? {} : { id: { in: input.ids ?? [] } }),
      },
      data: { readAt: new Date() },
    })
  }
}
