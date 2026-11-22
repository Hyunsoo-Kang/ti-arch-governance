import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { BaselineRepository, BaselineRow } from '../application/baseline.repository.js'
import type { BaselineItem } from '../domain/baseline-body.js'
import { maxKey, minKey } from '../domain/version-range.js'

@Injectable()
export class PrismaBaselineRepository implements BaselineRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async create(artifactId: string): Promise<void> {
    await this.db.client.baseline.create({ data: { artifactId } })
  }

  baseline(artifactId: string): Promise<BaselineRow | null> {
    return this.db.client.baseline.findUnique({ where: { artifactId } })
  }

  async setNextItemNo(artifactId: string, nextItemNo: number): Promise<void> {
    await this.db.client.baseline.update({ where: { artifactId }, data: { nextItemNo } })
  }

  async setReplacement(artifactId: string, replacedByArtifactId: string | null): Promise<void> {
    await this.db.client.baseline.update({ where: { artifactId }, data: { replacedByArtifactId } })
  }

  async replaceItems(versionId: string, items: readonly BaselineItem[]): Promise<void> {
    await this.db.client.baselineItem.deleteMany({ where: { versionId } })
    if (items.length === 0) return
    await this.db.client.baselineItem.createMany({
      data: items.map((item, position) => ({
        versionId,
        itemNo: item.no,
        technologyId: item.technologyId,
        categoryId: item.categoryId,
        minVersion: item.minVersion,
        maxVersion: item.maxVersion,
        minKey: minKey(item.minVersion) ?? [],
        maxKey: maxKey(item.maxVersion) ?? [],
        level: item.level,
        sunsetOn: item.sunsetOn ? new Date(`${item.sunsetOn}T00:00:00Z`) : null,
        replacementNo: item.replacementNo,
        position,
      })),
    })
  }
}
