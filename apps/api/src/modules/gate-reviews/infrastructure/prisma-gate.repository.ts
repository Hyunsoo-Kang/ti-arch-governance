import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  ApprovalLineVersionRow,
  ChecklistVersionRow,
  GateRepository,
  GateRow,
} from '../application/gate.repository.js'
import { type ChecklistItem, parseItems, parseStages, type Stage } from '../domain/templates.js'

const gateSelect = {
  id: true,
  name: true,
  description: true,
  sortOrder: true,
  skippable: true,
  active: true,
  nextItemNo: true,
} as const

type ChecklistRecord = {
  id: string
  gateId: string
  versionNo: number
  items: Prisma.JsonValue
  createdBy: string
  createdAt: Date
}
type LineRecord = {
  id: string
  gateId: string
  versionNo: number
  stages: Prisma.JsonValue
  createdBy: string
  createdAt: Date
}

const toChecklist = (r: ChecklistRecord): ChecklistVersionRow => ({ ...r, items: parseItems(r.items) })
const toLine = (r: LineRecord): ApprovalLineVersionRow => ({ ...r, stages: parseStages(r.stages) })

@Injectable()
export class PrismaGateRepository implements GateRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  gates(): Promise<GateRow[]> {
    return this.db.client.reviewGate.findMany({ select: gateSelect, orderBy: { sortOrder: 'asc' } })
  }

  gate(id: string): Promise<GateRow | null> {
    return this.db.client.reviewGate.findUnique({ where: { id }, select: gateSelect })
  }

  async nameTaken(name: string, exceptId?: string): Promise<boolean> {
    const found = await this.db.client.reviewGate.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    })
    return found !== null
  }

  async createGate(input: {
    name: string
    description: string | null
    skippable: boolean
  }): Promise<GateRow> {
    const last = await this.db.client.reviewGate.aggregate({ _max: { sortOrder: true } })
    return this.db.client.reviewGate.create({
      data: { ...input, sortOrder: (last._max.sortOrder ?? 0) + 1 },
      select: gateSelect,
    })
  }

  updateGate(
    id: string,
    patch: Partial<Pick<GateRow, 'name' | 'description' | 'skippable' | 'active' | 'nextItemNo'>>,
  ): Promise<GateRow> {
    return this.db.client.reviewGate.update({ where: { id }, data: patch, select: gateSelect })
  }

  async reorder(ids: readonly string[]): Promise<void> {
    for (const [index, id] of ids.entries())
      await this.db.client.reviewGate.update({ where: { id }, data: { sortOrder: index + 1 } })
  }

  async latestChecklist(gateId: string): Promise<ChecklistVersionRow | null> {
    const row = await this.db.client.reviewChecklistVersion.findFirst({
      where: { gateId },
      orderBy: { versionNo: 'desc' },
    })
    return row ? toChecklist(row) : null
  }

  async checklist(id: string): Promise<ChecklistVersionRow | null> {
    const row = await this.db.client.reviewChecklistVersion.findUnique({ where: { id } })
    return row ? toChecklist(row) : null
  }

  async checklistByNo(gateId: string, versionNo: number): Promise<ChecklistVersionRow | null> {
    const row = await this.db.client.reviewChecklistVersion.findUnique({
      where: { gateId_versionNo: { gateId, versionNo } },
    })
    return row ? toChecklist(row) : null
  }

  async publishChecklist(
    gateId: string,
    items: readonly ChecklistItem[],
    createdBy: string,
  ): Promise<ChecklistVersionRow> {
    const latest = await this.latestChecklist(gateId)
    const row = await this.db.client.reviewChecklistVersion.create({
      data: {
        gateId,
        versionNo: (latest?.versionNo ?? 0) + 1,
        items: items,
        createdBy,
      },
    })
    return toChecklist(row)
  }

  async latestLine(gateId: string): Promise<ApprovalLineVersionRow | null> {
    const row = await this.db.client.reviewApprovalLineVersion.findFirst({
      where: { gateId },
      orderBy: { versionNo: 'desc' },
    })
    return row ? toLine(row) : null
  }

  async line(id: string): Promise<ApprovalLineVersionRow | null> {
    const row = await this.db.client.reviewApprovalLineVersion.findUnique({ where: { id } })
    return row ? toLine(row) : null
  }

  async lineByNo(gateId: string, versionNo: number): Promise<ApprovalLineVersionRow | null> {
    const row = await this.db.client.reviewApprovalLineVersion.findUnique({
      where: { gateId_versionNo: { gateId, versionNo } },
    })
    return row ? toLine(row) : null
  }

  async publishLine(
    gateId: string,
    stages: readonly Stage[],
    createdBy: string,
  ): Promise<ApprovalLineVersionRow> {
    const latest = await this.latestLine(gateId)
    const row = await this.db.client.reviewApprovalLineVersion.create({
      data: {
        gateId,
        versionNo: (latest?.versionNo ?? 0) + 1,
        stages: stages,
        createdBy,
      },
    })
    return toLine(row)
  }

  async latestChecklists(): Promise<ChecklistVersionRow[]> {
    const gates = await this.db.client.reviewGate.findMany({ select: { id: true } })
    const rows = await Promise.all(gates.map((g) => this.latestChecklist(g.id)))
    return rows.filter((r): r is ChecklistVersionRow => r !== null)
  }
}
