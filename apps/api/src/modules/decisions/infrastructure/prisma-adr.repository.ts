import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { AdrRepository, AdrRow, GroundItemRow } from '../application/adr.repository.js'

@Injectable()
export class PrismaAdrRepository implements AdrRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async create(artifactId: string, area: ArchitectArea): Promise<void> {
    await this.db.client.adr.create({ data: { artifactId, architectArea: area } })
  }

  adr(artifactId: string): Promise<AdrRow | null> {
    return this.db.client.adr.findUnique({ where: { artifactId } })
  }

  async adrs(artifactIds: readonly string[]): Promise<Map<string, AdrRow>> {
    if (artifactIds.length === 0) return new Map()
    const rows = await this.db.client.adr.findMany({ where: { artifactId: { in: [...artifactIds] } } })
    return new Map(rows.map((r) => [r.artifactId, r]))
  }

  async setNextOptionNo(artifactId: string, nextOptionNo: number): Promise<void> {
    await this.db.client.adr.update({ where: { artifactId }, data: { nextOptionNo } })
  }

  async setSupersededBy(artifactId: string, supersededByArtifactId: string | null): Promise<void> {
    await this.db.client.adr.update({ where: { artifactId }, data: { supersededByArtifactId } })
  }

  async replaceRows(
    versionId: string,
    technologyIds: readonly string[],
    systemIds: readonly string[],
  ): Promise<void> {
    await this.db.client.adrTechnology.deleteMany({ where: { versionId } })
    await this.db.client.adrSystem.deleteMany({ where: { versionId } })
    if (technologyIds.length > 0)
      await this.db.client.adrTechnology.createMany({
        data: [...new Set(technologyIds)].map((technologyId) => ({ versionId, technologyId })),
      })
    if (systemIds.length > 0)
      await this.db.client.adrSystem.createMany({
        data: [...new Set(systemIds)].map((systemId) => ({ versionId, systemId })),
      })
  }

  async replaceGroundItems(
    versionId: string,
    items: readonly Omit<GroundItemRow, 'versionId'>[],
  ): Promise<void> {
    await this.db.client.adrGroundItem.deleteMany({ where: { versionId } })
    if (items.length > 0)
      await this.db.client.adrGroundItem.createMany({ data: items.map((i) => ({ ...i, versionId })) })
  }

  groundItems(versionIds: readonly string[]): Promise<GroundItemRow[]> {
    if (versionIds.length === 0) return Promise.resolve([])
    return this.db.client.adrGroundItem.findMany({
      where: { versionId: { in: [...versionIds] } },
      orderBy: [{ referenceId: 'asc' }, { itemNo: 'asc' }],
    })
  }

  technologies(versionIds: readonly string[]): Promise<{ versionId: string; technologyId: string }[]> {
    if (versionIds.length === 0) return Promise.resolve([])
    return this.db.client.adrTechnology.findMany({
      where: { versionId: { in: [...versionIds] } },
      select: { versionId: true, technologyId: true },
    })
  }
}
