import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { PrincipleRepository, PrincipleRow } from '../application/principle.repository.js'

@Injectable()
export class PrismaPrincipleRepository implements PrincipleRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async createPrinciple(artifactId: string): Promise<void> {
    await this.db.client.principle.create({ data: { artifactId } })
  }

  async principle(artifactId: string): Promise<PrincipleRow | null> {
    const row = await this.db.client.principle.findUnique({ where: { artifactId } })
    return row
      ? {
          artifactId: row.artifactId,
          catalogRank: row.catalogRank === null ? null : Number(row.catalogRank),
          replacedByArtifactId: row.replacedByArtifactId,
        }
      : null
  }

  async setReplacement(artifactId: string, replacedByArtifactId: string | null): Promise<void> {
    await this.db.client.principle.update({ where: { artifactId }, data: { replacedByArtifactId } })
  }

  async setCatalogRank(artifactId: string, rank: number | null): Promise<void> {
    await this.db.client.principle.update({ where: { artifactId }, data: { catalogRank: rank } })
  }

  async ranked(area?: 'AA' | 'TA' | 'DA') {
    const rows = await this.db.client.principle.findMany({
      where: { catalogRank: { not: null }, ...(area ? { artifact: { architectArea: area } } : {}) },
      select: {
        artifactId: true,
        catalogRank: true,
        artifact: {
          select: {
            code: true,
            architectArea: true,
            project: {
              select: {
                id: true,
                code: true,
                name: true,
                status: true,
                division: { select: { code: true } },
              },
            },
          },
        },
      },
      orderBy: { catalogRank: 'asc' },
    })
    return rows.map((r) => ({
      artifactId: r.artifactId,
      code: r.artifact.code,
      area: r.artifact.architectArea as 'AA' | 'TA' | 'DA',
      rank: Number(r.catalogRank),
      project: r.artifact.project
        ? {
            id: r.artifact.project.id,
            code: r.artifact.project.code,
            name: r.artifact.project.name,
            division: r.artifact.project.division.code,
            status: r.artifact.project.status,
          }
        : null,
    }))
  }

  async maxRank(area: 'AA' | 'TA' | 'DA'): Promise<number | null> {
    const row = await this.db.client.principle.aggregate({
      where: { artifact: { architectArea: area } },
      _max: { catalogRank: true },
    })
    return row._max.catalogRank === null ? null : Number(row._max.catalogRank)
  }
}
