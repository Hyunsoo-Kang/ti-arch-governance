import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { CycleRow, ReviewRow, ReviewStore, SystemRow } from '../application/review.store.js'
import type { ReviewResult } from '../domain/result.js'

const cycleSelect = {
  id: true,
  systemId: true,
  name: true,
  startsOn: true,
  endsOn: true,
  status: true,
} as const

@Injectable()
export class PrismaReviewStore implements ReviewStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async system(id: string): Promise<SystemRow | null> {
    const fields = { id: true, name: true, active: true, division: { select: { code: true } } } as const
    const row = await this.db.client.system.findUnique({
      where: { id },
      select: { ...fields, mergedInto: { select: fields } },
    })
    if (!row) return null
    const target = row.mergedInto ?? row
    return {
      id: target.id,
      name: target.name,
      active: target.active,
      divisionCode: target.division.code as DivisionCode,
    }
  }

  async systemFamily(id: string): Promise<string[]> {
    const merged = await this.db.client.system.findMany({ where: { mergedIntoId: id }, select: { id: true } })
    return [id, ...merged.map((m) => m.id)]
  }

  cycles(systemIds: readonly string[]): Promise<CycleRow[]> {
    return this.db.client.reviewCycle.findMany({
      where: { systemId: { in: [...systemIds] } },
      select: cycleSelect,
      orderBy: [{ createdAt: 'desc' }],
    })
  }

  cycle(id: string): Promise<CycleRow | null> {
    return this.db.client.reviewCycle.findUnique({ where: { id }, select: cycleSelect })
  }

  async cycleNameTaken(systemId: string, name: string, exceptId?: string): Promise<boolean> {
    const found = await this.db.client.reviewCycle.findFirst({
      where: {
        systemId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    })
    return found !== null
  }

  createCycle(input: Omit<CycleRow, 'id' | 'status'> & { createdBy: string }): Promise<CycleRow> {
    return this.db.client.reviewCycle.create({ data: input, select: cycleSelect })
  }

  updateCycle(
    id: string,
    patch: Partial<Pick<CycleRow, 'name' | 'startsOn' | 'endsOn' | 'status'>>,
  ): Promise<CycleRow> {
    return this.db.client.reviewCycle.update({ where: { id }, data: patch, select: cycleSelect })
  }

  async create(row: Pick<ReviewRow, 'artifactId' | 'systemId' | 'cycleId' | 'gateId'>): Promise<void> {
    await this.db.client.review.create({ data: row })
  }

  review(artifactId: string): Promise<ReviewRow | null> {
    return this.db.client.review.findUnique({ where: { artifactId } })
  }

  async existing(cycleId: string, gateId: string): Promise<string | null> {
    const row = await this.db.client.review.findFirst({
      where: { cycleId, gateId, discardedAt: null },
      select: { artifact: { select: { code: true } } },
    })
    return row?.artifact.code ?? null
  }

  async passedGates(cycleId: string): Promise<Set<string>> {
    const rows = await this.db.client.review.findMany({
      where: { cycleId, discardedAt: null, result: { not: null } },
      select: { gateId: true },
    })
    return new Set(rows.map((r) => r.gateId))
  }

  async setResult(artifactId: string, result: ReviewResult, at: Date): Promise<void> {
    await this.db.client.review.update({ where: { artifactId }, data: { result, resultAt: at } })
  }

  async discard(artifactId: string, at: Date): Promise<void> {
    await this.db.client.review.update({ where: { artifactId }, data: { discardedAt: at } })
  }

  async takeFindingNo(artifactId: string): Promise<number> {
    const row = await this.db.client.review.update({
      where: { artifactId },
      data: { nextFindingNo: { increment: 1 } },
      select: { nextFindingNo: true },
    })
    return row.nextFindingNo - 1
  }

  async replaceGroundItems(
    versionId: string,
    rows: readonly { referenceId: string; itemNo: number }[],
  ): Promise<void> {
    await this.db.client.reviewGroundItem.deleteMany({ where: { versionId } })
    if (rows.length > 0)
      await this.db.client.reviewGroundItem.createMany({ data: rows.map((r) => ({ versionId, ...r })) })
  }

  groundItems(versionIds: readonly string[]) {
    return this.db.client.reviewGroundItem.findMany({
      where: { versionId: { in: [...versionIds] } },
      select: { versionId: true, referenceId: true, itemNo: true },
    })
  }
}
