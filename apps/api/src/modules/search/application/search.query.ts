import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { readScope, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { summarizeArtifact, summaryInclude } from '../../artifacts/index.js'

export const SEARCH_LIMIT = 20

export interface SearchHitView {
  code: string
  title: string
  type: string
  status: string
  needsReview: boolean
  href: string
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`)
}

@Injectable()
export class SearchQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(actor: Subject, raw: string): Promise<SearchHitView[]> {
    const q = raw.trim()
    const scope = readScope(actor)
    if (!q || scope.kind === 'none') return []
    const prefix = `${escapeLike(q.toUpperCase())}%`
    const contains = `%${escapeLike(q)}%`
    const codeMatch = Prisma.sql`a.code LIKE ${prefix}`
    const draftTitle = Prisma.sql`a.search_title ILIKE ${contains}`
    const approvedTitle = Prisma.sql`a.approved_title ILIKE ${contains}`
    const inDivisions = (codes: readonly string[]) => Prisma.sql`EXISTS (
      SELECT 1 FROM artifact_division ad JOIN division d ON d.id = ad.division_id
      WHERE ad.artifact_id = a.id AND d.code = ANY(${[...codes]}::text[]))`

    const visible =
      scope.kind === 'all'
        ? Prisma.sql`(${codeMatch} OR ${draftTitle})`
        : Prisma.sql`(
            (
              (a.author_id = ${scope.userId}::uuid OR a.owner_id = ${scope.userId}::uuid
                OR ${inDivisions(scope.unapprovedIn)}
                OR EXISTS (
                  SELECT 1 FROM artifact_participant p JOIN artifact_version v ON v.id = p.version_id
                  WHERE v.artifact_id = a.id AND p.user_id = ${scope.userId}::uuid))
              AND (${codeMatch} OR ${draftTitle})
            ) OR (
              a.approved_version_no IS NOT NULL AND ${inDivisions(scope.approvedIn)}
              AND (${codeMatch} OR ${approvedTitle})
            )
          )`

    const ids = await this.db.client.$queryRaw<{ id: string }[]>`
      SELECT a.id FROM artifact a
      WHERE ${visible}
      ORDER BY (${codeMatch}) DESC, a.updated_at DESC
      LIMIT ${SEARCH_LIMIT}`
    if (ids.length === 0) return []

    const rows = await this.db.client.artifact.findMany({
      where: { id: { in: ids.map((r) => r.id) } },
      include: summaryInclude,
    })
    const order = new Map(ids.map((r, i) => [r.id, i]))
    return rows
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      .flatMap((row) => {
        const view = summarizeArtifact(actor, row)
        return view
          ? [
              {
                code: view.code,
                title: view.title,
                type: view.type,
                status: view.status,
                needsReview: view.needsReview,
                href:
                  view.type === 'PRN'
                    ? `/principles/${view.code}`
                    : view.type === 'BSL'
                      ? `/baselines/${view.code}`
                      : view.type === 'ADR'
                        ? `/adrs/${view.code}`
                        : `/artifacts/${view.code}`,
              },
            ]
          : []
      })
  }
}
