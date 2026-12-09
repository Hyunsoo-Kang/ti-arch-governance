import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { StoredFinding, StoredMatrixRow } from '../domain/proposal.js'
import type {
  ItemKind,
  ItemStatus,
  ReleaseItem,
  ReleaseWarnings,
  StoredItem,
} from '../domain/proposal-followup.js'

const json = (value: unknown) => value as Prisma.InputJsonValue

export interface ReleaseRecord {
  id: string
  requestId: string
  number: number
  note: string
  sectionIds: string[]
  matrix: StoredMatrixRow[]
  findings: StoredFinding[]
  items: ReleaseItem[]
  warnings: ReleaseWarnings
  finalizedBy: string
  createdAt: Date
}

type ItemRow = Prisma.AiProposalItemGetPayload<object>
type ReleaseRow = Prisma.AiProposalReleaseGetPayload<object>

const toItem = (row: ItemRow): StoredItem => ({
  key: row.key,
  kind: row.kind as ItemKind,
  status: row.status as ItemStatus,
  content: row.content,
  documentId: row.documentId,
  note: row.note,
  appliedStatus: row.appliedStatus as ItemStatus,
  appliedContent: row.appliedContent,
  appliedAt: row.appliedAt,
  updatedBy: row.updatedBy,
  updatedAt: row.updatedAt,
})

const toRelease = (row: ReleaseRow): ReleaseRecord => ({
  id: row.id,
  requestId: row.requestId,
  number: row.number,
  note: row.note,
  sectionIds: row.sectionIds,
  matrix: row.matrix as unknown as StoredMatrixRow[],
  findings: row.findings as unknown as StoredFinding[],
  items: row.items as unknown as ReleaseItem[],
  warnings: row.warnings as unknown as ReleaseWarnings,
  finalizedBy: row.finalizedBy,
  createdAt: row.createdAt,
})

/** 056 제안 초안 팔로업: 가정·질문 상태와 확정판 */
@Injectable()
export class ProposalFollowupStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async items(requestId: string): Promise<StoredItem[]> {
    const rows = await this.db.client.aiProposalItem.findMany({
      where: { requestId },
      orderBy: { key: 'asc' },
    })
    return rows.map(toItem)
  }

  /** 상태 바꾸기. 처음이면 만들고(반영한 상태는 open), 있으면 반영한 상태는 그대로 둔다 */
  async upsertItem(
    requestId: string,
    input: {
      key: string
      kind: ItemKind
      status: ItemStatus
      content: string | null
      documentId: string | null
      note: string | null
      updatedBy: string
    },
  ): Promise<{ before: StoredItem | null; after: StoredItem }> {
    const where = { requestId_key: { requestId, key: input.key } }
    const before = await this.db.client.aiProposalItem.findUnique({ where })
    const data = {
      status: input.status,
      content: input.content,
      documentId: input.documentId,
      note: input.note,
      updatedBy: input.updatedBy,
      updatedAt: new Date(),
    }
    const row = await this.db.client.aiProposalItem.upsert({
      where,
      create: { requestId, key: input.key, kind: input.kind, ...data },
      update: data,
    })
    return { before: before ? toItem(before) : null, after: toItem(row) }
  }

  /** 반영됨: 반영할 때 본 (상태, 내용)을 반영한 상태로. 그사이 또 바뀌었으면 그 항목은 대기로 남는다 */
  async markApplied(
    requestId: string,
    applied: readonly { key: string; status: ItemStatus; content: string | null }[],
  ): Promise<void> {
    const now = new Date()
    for (const a of applied)
      await this.db.client.aiProposalItem.update({
        where: { requestId_key: { requestId, key: a.key } },
        data: { appliedStatus: a.status, appliedContent: a.content, appliedAt: now },
      })
  }

  async releases(requestId: string): Promise<ReleaseRecord[]> {
    const rows = await this.db.client.aiProposalRelease.findMany({
      where: { requestId },
      orderBy: { number: 'desc' },
    })
    return rows.map(toRelease)
  }

  async release(requestId: string, number: number): Promise<ReleaseRecord | null> {
    const row = await this.db.client.aiProposalRelease.findUnique({
      where: { requestId_number: { requestId, number } },
    })
    return row ? toRelease(row) : null
  }

  /** 다음 번호로 확정. 동시에 확정하면 번호 유일 제약에 걸린다 */
  async createRelease(input: Omit<ReleaseRecord, 'id' | 'number' | 'createdAt'>): Promise<ReleaseRecord> {
    const last = await this.db.client.aiProposalRelease.findFirst({
      where: { requestId: input.requestId },
      orderBy: { number: 'desc' },
      select: { number: true },
    })
    const row = await this.db.client.aiProposalRelease.create({
      data: {
        requestId: input.requestId,
        number: (last?.number ?? 0) + 1,
        note: input.note,
        sectionIds: input.sectionIds,
        matrix: json(input.matrix),
        findings: json(input.findings),
        items: json(input.items),
        warnings: json(input.warnings),
        finalizedBy: input.finalizedBy,
      },
    })
    return toRelease(row)
  }

  async documentTitles(ids: readonly string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const rows = await this.db.client.projectDocument.findMany({
      where: { id: { in: unique } },
      select: { id: true, title: true, revision: true },
    })
    return new Map(rows.map((r) => [r.id, `${r.title} (${r.revision}판)`]))
  }

  async names(ids: readonly string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const rows = await this.db.client.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    })
    return new Map(rows.map((r) => [r.id, r.name]))
  }
}
