import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { FindingEventRow, FindingRow, FindingStore } from '../application/finding.store.js'
import { linkSchema } from '../domain/rev-body.js'
import { groundRefSchema } from '../domain/templates.js'

type Record_ = Omit<FindingRow, 'grounds'> & { grounds: Prisma.JsonValue }
const json = (value: unknown) => value as Prisma.InputJsonValue
const toRow = (r: Record_): FindingRow => ({ ...r, grounds: groundRefSchema.array().parse(r.grounds) })
const select = {
  id: true,
  reviewId: true,
  no: true,
  title: true,
  body: true,
  severity: true,
  grounds: true,
  checklistItemNos: true,
  assigneeId: true,
  dueOn: true,
  status: true,
  remindedAt: true,
  createdBy: true,
  createdAt: true,
} as const

@Injectable()
export class PrismaFindingStore implements FindingStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(reviewId: string): Promise<FindingRow[]> {
    return (
      await this.db.client.reviewFinding.findMany({ where: { reviewId }, select, orderBy: { no: 'asc' } })
    ).map(toRow)
  }

  async get(reviewId: string, no: number): Promise<FindingRow | null> {
    const row = await this.db.client.reviewFinding.findUnique({
      where: { reviewId_no: { reviewId, no } },
      select,
    })
    return row ? toRow(row) : null
  }

  async create(input: Omit<FindingRow, 'id' | 'status' | 'remindedAt' | 'createdAt'>): Promise<FindingRow> {
    return toRow(
      await this.db.client.reviewFinding.create({ data: { ...input, grounds: json(input.grounds) }, select }),
    )
  }

  async update(id: string, patch: Parameters<FindingStore['update']>[1]): Promise<FindingRow> {
    const { grounds, ...rest } = patch
    return toRow(
      await this.db.client.reviewFinding.update({
        where: { id },
        data: { ...rest, ...(grounds ? { grounds: json(grounds) } : {}) },
        select,
      }),
    )
  }

  async addEvent(event: Omit<FindingEventRow, 'at'>): Promise<void> {
    await this.db.client.reviewFindingEvent.create({ data: { ...event, evidence: json(event.evidence) } })
  }

  async events(findingIds: readonly string[]): Promise<FindingEventRow[]> {
    const rows = await this.db.client.reviewFindingEvent.findMany({
      where: { findingId: { in: [...findingIds] } },
      select: { findingId: true, kind: true, actorId: true, note: true, evidence: true, at: true },
      orderBy: { at: 'asc' },
    })
    return rows.map((r) => ({ ...r, evidence: linkSchema.array().parse(r.evidence) }))
  }

  async claimReminder(id: string, at: Date): Promise<boolean> {
    const { count } = await this.db.client.reviewFinding.updateMany({
      where: { id, remindedAt: null },
      data: { remindedAt: at },
    })
    return count === 1
  }

  async dueSoon(until: Date): Promise<(FindingRow & { code: string })[]> {
    const rows = await this.db.client.reviewFinding.findMany({
      where: {
        status: { in: ['open', 'resolved'] },
        remindedAt: null,
        dueOn: { not: null, lte: until },
        // 폐기된 리뷰의 지적사항은 알리지 않는다
        review: { discardedAt: null, artifact: { lifecycle: 'active' } },
      },
      select: { ...select, review: { select: { artifact: { select: { code: true } } } } },
    })
    return rows.map(({ review, ...r }) => ({ ...toRow(r), code: review.artifact.code }))
  }
}
