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
  /** 번호 페이지(1부터). 커서가 있으면 무시한다 */
  page?: number | undefined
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
const ACTOR_MATCH_MAX = 50

type Where = Prisma.AuditEntryWhereInput
type AuditRow = Awaited<ReturnType<Database['client']['auditEntry']['findMany']>>[number]
type ActorRef = NonNullable<AuditEntryView['actor']>

function periodCondition(filter: AuditFilter): Where[] {
  if (!filter.from && !filter.to) return []
  return [
    {
      occurredAt: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lt: filter.to } : {}) },
    },
  ]
}

function entryView(r: AuditRow, actors: ReadonlyMap<string, ActorRef>): AuditEntryView {
  return {
    id: r.id.toString(),
    occurredAt: r.occurredAt.toISOString(),
    actor: r.actorId ? (actors.get(r.actorId) ?? { id: r.actorId, name: '', active: false }) : null,
    actorEmail: r.actorEmail,
    action: r.action,
    targetType: r.targetType,
    targetId: r.targetId,
    before: r.before,
    after: r.after,
    traceId: r.traceId,
  }
}

@Injectable()
export class ListAuditQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(
    actor: Subject,
    filter: AuditFilter,
  ): Promise<{ items: AuditEntryView[]; nextCursor: string | null; total: number; page: number }> {
    requireAdmin(actor, 'audit.read')
    if (filter.cursor && !CURSOR.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const where: Where[] = [
      ...periodCondition(filter),
      ...(filter.actorId ? [{ actorId: filter.actorId }] : []),
      ...(filter.actor ? [await this.actorCondition(filter.actor)] : []),
      ...(filter.targetType ? [{ targetType: filter.targetType }] : []),
      ...(filter.targetId ? [{ targetId: filter.targetId }] : []),
      ...(filter.actionPrefix ? [{ action: { startsWith: filter.actionPrefix } }] : []),
    ]
    const total = await this.db.client.auditEntry.count({ where: { AND: where } })
    const page = filter.cursor ? 1 : (filter.page ?? 1)
    if (filter.cursor) where.push({ id: { lt: BigInt(filter.cursor) } })

    const rows = await this.db.client.auditEntry.findMany({
      where: { AND: where },
      orderBy: { id: 'desc' },
      take: filter.limit + 1,
      ...(filter.cursor ? {} : { skip: (page - 1) * filter.limit }),
    })
    const shown = rows.slice(0, filter.limit)
    const actors = await this.actorsOf(shown)
    return {
      total,
      page,
      items: shown.map((r) => entryView(r, actors)),
      nextCursor: rows.length > filter.limit ? (shown.at(-1)?.id.toString() ?? null) : null,
    }
  }

  private async actorCondition(raw: string): Promise<Where> {
    const q = raw.trim()
    const users = await this.db.client.user.findMany({
      where: {
        OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }],
      },
      select: { id: true },
      take: ACTOR_MATCH_MAX,
    })
    return {
      OR: [{ actorId: { in: users.map((u) => u.id) } }, { actorEmail: { contains: q, mode: 'insensitive' } }],
    }
  }

  private async actorsOf(rows: readonly AuditRow[]): Promise<Map<string, ActorRef>> {
    const actorIds = [...new Set(rows.flatMap((r) => (r.actorId === null ? [] : [r.actorId])))]
    const users = await this.db.client.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true, status: true },
    })
    return new Map(users.map((u) => [u.id, { id: u.id, name: u.name, active: u.status === 'active' }]))
  }
}
