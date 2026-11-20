import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'

export interface AuditFilter {
  from?: Date | undefined
  to?: Date | undefined
  actorId?: string | undefined
  actor?: string | undefined
  targetType?: string | undefined
  targetId?: string | undefined
  actionPrefix?: string | undefined
  cursor?: string | undefined
  limit: number
}

export interface AuditEntryView {
  id: string
  occurredAt: string
  actor: { id: string; name: string; active: boolean } | null
  actorEmail: string | null
  action: string
  targetType: string
  targetId: string | null
  before: unknown
  after: unknown
  traceId: string
}

const CURSOR = /^[1-9]\d{0,18}$/

@Injectable()
export class ListAuditQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(
    actor: Subject,
    filter: AuditFilter,
  ): Promise<{ items: AuditEntryView[]; nextCursor: string | null }> {
    requireAdmin(actor, 'audit.read')
    if (filter.cursor && !CURSOR.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const where: Prisma.AuditEntryWhereInput[] = []
    if (filter.from || filter.to)
      where.push({
        occurredAt: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lt: filter.to } : {}) },
      })
    if (filter.actorId) where.push({ actorId: filter.actorId })
    if (filter.actor) {
      const q = filter.actor.trim()
      const users = await this.db.client.user.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
        take: 50,
      })
      where.push({
        OR: [
          { actorId: { in: users.map((u) => u.id) } },
          { actorEmail: { contains: q, mode: 'insensitive' } },
        ],
      })
    }
    if (filter.targetType) where.push({ targetType: filter.targetType })
    if (filter.targetId) where.push({ targetId: filter.targetId })
    if (filter.actionPrefix) where.push({ action: { startsWith: filter.actionPrefix } })
    if (filter.cursor) where.push({ id: { lt: BigInt(filter.cursor) } })

    const rows = await this.db.client.auditEntry.findMany({
      where: { AND: where },
      orderBy: { id: 'desc' },
      take: filter.limit + 1,
    })
    const page = rows.slice(0, filter.limit)
    const actorIds = [...new Set(page.map((r) => r.actorId).filter((id): id is string => id !== null))]
    const users = new Map(
      (
        await this.db.client.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, status: true },
        })
      ).map((u) => [u.id, { id: u.id, name: u.name, active: u.status === 'active' }]),
    )
    return {
      items: page.map((r) => ({
        id: r.id.toString(),
        occurredAt: r.occurredAt.toISOString(),
        actor: r.actorId ? (users.get(r.actorId) ?? { id: r.actorId, name: '', active: false }) : null,
        actorEmail: r.actorEmail,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        before: r.before,
        after: r.after,
        traceId: r.traceId,
      })),
      nextCursor: rows.length > filter.limit ? (page.at(-1)?.id.toString() ?? null) : null,
    }
  }
}
