import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  Decision,
  PrincipleRepository,
  PrincipleRow,
  RequestKind,
  RequestStatus,
  ReviewRequestRow,
} from '../application/principle.repository.js'

const withReviewers = { reviewers: { orderBy: { addedAt: 'asc' } } } as const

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
        artifact: { select: { code: true, architectArea: true } },
      },
      orderBy: { catalogRank: 'asc' },
    })
    return rows.map((r) => ({
      artifactId: r.artifactId,
      code: r.artifact.code,
      area: r.artifact.architectArea as 'AA' | 'TA' | 'DA',
      rank: Number(r.catalogRank),
    }))
  }

  async maxRank(area: 'AA' | 'TA' | 'DA'): Promise<number | null> {
    const row = await this.db.client.principle.aggregate({
      where: { artifact: { architectArea: area } },
      _max: { catalogRank: true },
    })
    return row._max.catalogRank === null ? null : Number(row._max.catalogRank)
  }

  async addEditor(versionId: string, userId: string): Promise<boolean> {
    const created = await this.db.client.principleVersionEditor.createMany({
      data: [{ versionId, userId }],
      skipDuplicates: true,
    })
    return created.count > 0
  }

  async editors(versionIds: readonly string[]): Promise<Map<string, string[]>> {
    const rows = await this.db.client.principleVersionEditor.findMany({
      where: { versionId: { in: [...versionIds] } },
      orderBy: { firstSavedAt: 'asc' },
    })
    const map = new Map<string, string[]>()
    for (const row of rows) map.set(row.versionId, [...(map.get(row.versionId) ?? []), row.userId])
    return map
  }

  openRequest(versionId: string): Promise<ReviewRequestRow | null> {
    return this.db.client.principleReviewRequest.findFirst({
      where: { versionId, status: 'open' },
      include: withReviewers,
    })
  }

  requests(versionIds: readonly string[]): Promise<ReviewRequestRow[]> {
    return this.db.client.principleReviewRequest.findMany({
      where: { versionId: { in: [...versionIds] } },
      include: withReviewers,
      orderBy: { requestedAt: 'asc' },
    })
  }

  async createRequest(input: {
    versionId: string
    kind: RequestKind
    requestedBy: string
    reason: string | null
    replacementArtifactId: string | null
    reviewerIds: readonly string[]
  }): Promise<string> {
    const row = await this.db.client.principleReviewRequest.create({
      data: {
        versionId: input.versionId,
        kind: input.kind,
        requestedBy: input.requestedBy,
        reason: input.reason,
        replacementArtifactId: input.replacementArtifactId,
        reviewers: { create: input.reviewerIds.map((userId) => ({ userId, addedBy: input.requestedBy })) },
      },
      select: { id: true },
    })
    return row.id
  }

  async closeRequest(id: string, status: Exclude<RequestStatus, 'open'>, at: Date): Promise<void> {
    await this.db.client.principleReviewRequest.update({ where: { id }, data: { status, closedAt: at } })
  }

  async addReviewers(requestId: string, userIds: readonly string[], addedBy: string): Promise<void> {
    for (const userId of userIds)
      await this.db.client.principleReviewer.upsert({
        where: { requestId_userId: { requestId, userId } },
        create: { requestId, userId, addedBy },
        update: { removedAt: null, decision: 'pending', decidedAt: null, comment: null, addedBy },
      })
  }

  async removeReviewer(requestId: string, userId: string, at: Date): Promise<void> {
    await this.db.client.principleReviewer.update({
      where: { requestId_userId: { requestId, userId } },
      data: { removedAt: at },
    })
  }

  async decide(
    requestId: string,
    userId: string,
    decision: Exclude<Decision, 'pending'>,
    comment: string | null,
    at: Date,
  ): Promise<void> {
    await this.db.client.principleReviewer.update({
      where: { requestId_userId: { requestId, userId } },
      data: { decision, comment, decidedAt: at },
    })
  }

  openRequestsWithReviewer(userId: string): Promise<ReviewRequestRow[]> {
    return this.db.client.principleReviewRequest.findMany({
      where: { status: 'open', reviewers: { some: { userId, removedAt: null, decision: 'pending' } } },
      include: withReviewers,
    })
  }
}
