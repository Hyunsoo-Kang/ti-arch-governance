import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import {
  type ArtifactType,
  authorize,
  type DivisionCode,
  readScope,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { VersionStatus } from '../domain/version-status.js'
import type { ArtifactSummaryView } from './artifact-views.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_ROUNDS = 5

export interface ArtifactListFilter {
  type?: ArtifactType | undefined
  divisionCode?: DivisionCode | undefined
  status?: VersionStatus | undefined
  needsReview?: boolean | undefined
  cursor?: string | undefined
  limit: number
}

const include = {
  division: { select: { id: true, code: true, name: true } },
  versions: {
    orderBy: { versionNo: 'asc' },
    select: {
      versionNo: true,
      status: true,
      title: true,
      approvedAt: true,
      needsReviewSince: true,
      updatedAt: true,
      participants: { select: { userId: true } },
    },
  },
} as const satisfies Prisma.ArtifactInclude

type Row = Prisma.ArtifactGetPayload<{ include: typeof include }>

@Injectable()
export class ListArtifactsQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(
    actor: Subject,
    filter: ArtifactListFilter,
  ): Promise<{ items: ArtifactSummaryView[]; nextCursor: string | null }> {
    if (filter.cursor && !UUID.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const scope = readScope(actor)
    if (scope.kind === 'none') return { items: [], nextCursor: null }

    const where: Prisma.ArtifactWhereInput[] = []
    if (filter.type) where.push({ type: filter.type })
    if (filter.divisionCode) where.push({ division: { code: filter.divisionCode } })
    if (filter.status) where.push({ versions: { some: { status: filter.status } } })
    if (filter.needsReview) where.push({ versions: { some: { needsReviewSince: { not: null } } } })
    if (scope.kind === 'scoped') {
      where.push({
        OR: [
          { division: { code: { in: scope.approvedIn } }, approvedVersionNo: { not: null } },
          { authorId: scope.userId },
          { ownerId: scope.userId },
          { division: { code: { in: scope.unapprovedIn } } },
          { versions: { some: { participants: { some: { userId: scope.userId } } } } },
        ],
      })
    }

    const items: ArtifactSummaryView[] = []
    let cursor = filter.cursor
    let exhausted = false
    for (let round = 0; round < MAX_ROUNDS && items.length < filter.limit && !exhausted; round++) {
      const rows = await this.db.client.artifact.findMany({
        where: { AND: [...where, ...(cursor ? [{ id: { lt: cursor } }] : [])] },
        include,
        orderBy: { id: 'desc' },
        take: filter.limit * 2,
      })
      exhausted = rows.length < filter.limit * 2
      for (const row of rows) {
        cursor = row.id
        const view = this.summarize(actor, row)
        if (!view) continue
        if (filter.status && view.status !== filter.status) continue
        if (filter.needsReview && !view.needsReview) continue
        items.push(view)
        if (items.length === filter.limit) break
      }
    }
    return { items, nextCursor: items.length === filter.limit ? (cursor ?? null) : null }
  }

  private summarize(actor: Subject, row: Row): ArtifactSummaryView | null {
    const visible = row.versions.filter((v) =>
      authorize(actor, 'artifact.read', {
        type: row.type,
        architectArea: row.architectArea,
        divisionCode: row.division.code as DivisionCode,
        authorId: row.authorId,
        ownerId: row.ownerId,
        participantIds: v.participants.map((p) => p.userId),
        approved: v.approvedAt !== null,
      }),
    )
    const shown = visible.at(-1)
    if (!shown) return null
    const approvedVisible = visible.some((v) => v.versionNo === row.approvedVersionNo)
    return {
      code: row.code,
      type: row.type,
      division: { id: row.division.id, code: row.division.code as DivisionCode, name: row.division.name },
      title: shown.title,
      status: shown.status,
      needsReview: shown.needsReviewSince !== null,
      latestVersionNo: shown.versionNo,
      approvedVersionNo: approvedVisible ? row.approvedVersionNo : null,
      updatedAt: row.updatedAt.toISOString(),
    }
  }
}
