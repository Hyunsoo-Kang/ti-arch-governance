import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  Decision,
  RequestKind,
  RequestStatus,
  ReviewRepository,
  ReviewRequestRow,
} from '../application/review.repository.js'

const withReviewers = { reviewers: { orderBy: { addedAt: 'asc' } } } as const

@Injectable()
export class PrismaReviewRepository implements ReviewRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async addEditor(versionId: string, userId: string): Promise<boolean> {
    const created = await this.db.client.artifactVersionEditor.createMany({
      data: [{ versionId, userId }],
      skipDuplicates: true,
    })
    return created.count > 0
  }

  async editors(versionIds: readonly string[]): Promise<Map<string, string[]>> {
    const rows = await this.db.client.artifactVersionEditor.findMany({
      where: { versionId: { in: [...versionIds] } },
      orderBy: { firstSavedAt: 'asc' },
    })
    const map = new Map<string, string[]>()
    for (const row of rows) map.set(row.versionId, [...(map.get(row.versionId) ?? []), row.userId])
    return map
  }

  openRequest(versionId: string): Promise<ReviewRequestRow | null> {
    return this.db.client.artifactReviewRequest.findFirst({
      where: { versionId, status: 'open' },
      include: withReviewers,
    })
  }

  requests(versionIds: readonly string[]): Promise<ReviewRequestRow[]> {
    return this.db.client.artifactReviewRequest.findMany({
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
    stages?: readonly { userId: string; stage: number }[]
  }): Promise<string> {
    const row = await this.db.client.artifactReviewRequest.create({
      data: {
        versionId: input.versionId,
        kind: input.kind,
        requestedBy: input.requestedBy,
        reason: input.reason,
        replacementArtifactId: input.replacementArtifactId,
        reviewers: {
          create: input.stages
            ? input.stages.map(({ userId, stage }) => ({ userId, stage, addedBy: input.requestedBy }))
            : input.reviewerIds.map((userId) => ({ userId, addedBy: input.requestedBy })),
        },
      },
      select: { id: true },
    })
    return row.id
  }

  async closeRequest(id: string, status: Exclude<RequestStatus, 'open'>, at: Date): Promise<void> {
    await this.db.client.artifactReviewRequest.update({ where: { id }, data: { status, closedAt: at } })
  }

  async addReviewers(requestId: string, userIds: readonly string[], addedBy: string): Promise<void> {
    for (const userId of userIds)
      await this.db.client.artifactReviewer.upsert({
        where: { requestId_userId: { requestId, userId } },
        create: { requestId, userId, addedBy },
        update: { removedAt: null, decision: 'pending', decidedAt: null, comment: null, addedBy },
      })
  }

  async removeReviewer(requestId: string, userId: string, at: Date): Promise<void> {
    await this.db.client.artifactReviewer.update({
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
    await this.db.client.artifactReviewer.update({
      where: { requestId_userId: { requestId, userId } },
      data: { decision, comment, decidedAt: at },
    })
  }

  async replaceStageReviewer(
    requestId: string,
    fromUserId: string,
    toUserId: string,
    stage: number,
    addedBy: string,
    at: Date,
  ): Promise<void> {
    await this.db.client.artifactReviewer.update({
      where: { requestId_userId: { requestId, userId: fromUserId } },
      data: { removedAt: at },
    })
    await this.db.client.artifactReviewer.upsert({
      where: { requestId_userId: { requestId, userId: toUserId } },
      create: { requestId, userId: toUserId, stage, addedBy },
      update: { stage, removedAt: null, decision: 'pending', decidedAt: null, comment: null, addedBy },
    })
  }

  openRequestsWithReviewer(userId: string): Promise<ReviewRequestRow[]> {
    return this.db.client.artifactReviewRequest.findMany({
      where: { status: 'open', reviewers: { some: { userId, removedAt: null, decision: 'pending' } } },
      include: withReviewers,
    })
  }
}
