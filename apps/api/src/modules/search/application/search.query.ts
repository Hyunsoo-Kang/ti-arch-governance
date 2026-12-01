import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import {
  type DivisionCode,
  readScope,
  seesReviewProgressOnly,
  type Subject,
} from '../../../shared/authz/index.js'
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
    // 리뷰·평가는 시스템 이름으로, 평가는 회차 이름으로도 찾는다(005 FR-035, 006 FR-046)
    const systemMatch = Prisma.sql`(EXISTS (
      SELECT 1 FROM review r JOIN system s ON s.id = r.system_id
      WHERE r.artifact_id = a.id AND s.name ILIKE ${contains})
      OR EXISTS (
      SELECT 1 FROM compliance_assessment ca JOIN system s ON s.id = ca.system_id
      LEFT JOIN compliance_campaign cc ON cc.id = ca.campaign_id
      WHERE ca.artifact_id = a.id AND (s.name ILIKE ${contains} OR cc.name ILIKE ${contains})))`
    const inDivisions = (codes: readonly string[]) => Prisma.sql`EXISTS (
      SELECT 1 FROM artifact_division ad JOIN division d ON d.id = ad.division_id
      WHERE ad.artifact_id = a.id AND d.code = ANY(${[...codes]}::text[]))`

    const visible =
      scope.kind === 'all'
        ? Prisma.sql`(${codeMatch} OR ${draftTitle} OR ${systemMatch})`
        : Prisma.sql`(
            (
              (a.author_id = ${scope.userId}::uuid OR a.owner_id = ${scope.userId}::uuid
                OR ${inDivisions(scope.unapprovedIn)}
                OR EXISTS (
                  SELECT 1 FROM artifact_participant p JOIN artifact_version v ON v.id = p.version_id
                  WHERE v.artifact_id = a.id AND p.user_id = ${scope.userId}::uuid))
              AND (${codeMatch} OR ${draftTitle} OR ${systemMatch})
            ) OR (
              a.approved_version_no IS NOT NULL AND ${inDivisions(scope.approvedIn)}
              AND (${codeMatch} OR ${approvedTitle} OR ${systemMatch})
            ) OR (
              a.type IN ('REV', 'CMP') AND ${inDivisions(scope.approvedIn)}
              AND EXISTS (SELECT 1 FROM artifact_version v WHERE v.artifact_id = a.id
                AND v.status IN ('in_review', 'approved', 'waived', 'rejected', 'superseded'))
              AND (${codeMatch} OR ${draftTitle} OR ${systemMatch})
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
        const view = summarizeArtifact(actor, row) ?? this.reviewProgressHit(actor, row)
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
                        : view.type === 'REV'
                          ? `/reviews/${view.code}`
                          : view.type === 'CMP'
                            ? `/compliance/${view.code}`
                            : `/artifacts/${view.code}`,
              },
            ]
          : []
      })
  }

  /** 영업은 결재 요청 이후 리뷰·평가를 ID·제목·진행 상태로만 찾는다(005 FR-031·FR-035, 006 FR-046) */
  private reviewProgressHit(actor: Subject, row: Parameters<typeof summarizeArtifact>[1]) {
    if (row.type !== 'REV' && row.type !== 'CMP') return null
    const divisions = row.divisions.map((d) => d.division.code as DivisionCode)
    if (!seesReviewProgressOnly(actor, divisions)) return null
    const requested = row.versions.filter((v) =>
      ['in_review', 'approved', 'waived', 'rejected', 'superseded'].includes(v.status),
    )
    const shown = requested.at(-1)
    if (!shown) return null
    return { code: row.code, title: shown.title, type: row.type, status: shown.status, needsReview: false }
  }
}
