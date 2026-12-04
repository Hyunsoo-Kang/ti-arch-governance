import { webLinks } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import {
  type DivisionCode,
  progressVersionOf,
  type ReadScope,
  readScope,
  REQUESTED_STATUSES,
  type Subject,
} from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { summarizeArtifact, summaryInclude } from '../../artifacts/index.js'

export const SEARCH_LIMIT = 20

/** 폐기된 리뷰·평가(영역 행의 discarded_at). 영업 진행 검색에서 뺀다 */
const DISCARDED = Prisma.sql`EXISTS (SELECT 1 FROM review r WHERE r.artifact_id = a.id AND r.discarded_at IS NOT NULL)
  OR EXISTS (SELECT 1 FROM compliance_assessment c WHERE c.artifact_id = a.id AND c.discarded_at IS NOT NULL)`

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

interface Matchers {
  code: Prisma.Sql
  draftTitle: Prisma.Sql
  approvedTitle: Prisma.Sql
  system: Prisma.Sql
}

function matchersOf(q: string): Matchers {
  const prefix = `${escapeLike(q.toUpperCase())}%`
  const contains = `%${escapeLike(q)}%`
  return {
    code: Prisma.sql`a.code LIKE ${prefix}`,
    draftTitle: Prisma.sql`a.search_title ILIKE ${contains}`,
    approvedTitle: Prisma.sql`a.approved_title ILIKE ${contains}`,
    // 리뷰·평가는 시스템 이름으로, 평가는 회차 이름으로도 찾는다(005 FR-035, 006 FR-046)
    system: Prisma.sql`(EXISTS (
      SELECT 1 FROM review r JOIN system s ON s.id = r.system_id
      WHERE r.artifact_id = a.id AND s.name ILIKE ${contains})
      OR EXISTS (
      SELECT 1 FROM compliance_assessment ca JOIN system s ON s.id = ca.system_id
      LEFT JOIN compliance_campaign cc ON cc.id = ca.campaign_id
      WHERE ca.artifact_id = a.id AND (s.name ILIKE ${contains} OR cc.name ILIKE ${contains})))`,
  }
}

const inDivisions = (codes: readonly string[]) => Prisma.sql`EXISTS (
  SELECT 1 FROM artifact_division ad JOIN division d ON d.id = ad.division_id
  WHERE ad.artifact_id = a.id AND d.code = ANY(${[...codes]}::text[]))`

function visibleWhere(scope: Exclude<ReadScope, { kind: 'none' }>, m: Matchers): Prisma.Sql {
  if (scope.kind === 'all') return Prisma.sql`(${m.code} OR ${m.draftTitle} OR ${m.system})`
  return Prisma.sql`(
    (
      (a.author_id = ${scope.userId}::uuid OR a.owner_id = ${scope.userId}::uuid
        OR ${inDivisions(scope.unapprovedIn)}
        OR EXISTS (
          SELECT 1 FROM artifact_participant p JOIN artifact_version v ON v.id = p.version_id
          WHERE v.artifact_id = a.id AND p.user_id = ${scope.userId}::uuid))
      AND (${m.code} OR ${m.draftTitle} OR ${m.system})
    ) OR (
      a.approved_version_no IS NOT NULL AND ${inDivisions(scope.approvedIn)}
      AND (${m.code} OR ${m.approvedTitle} OR ${m.system})
    ) OR (
      a.type IN ('REV', 'CMP') AND ${inDivisions(scope.approvedIn)} AND NOT (${DISCARDED})
      AND EXISTS (SELECT 1 FROM artifact_version v WHERE v.artifact_id = a.id
        AND v.status::text IN (${Prisma.join([...REQUESTED_STATUSES])}))
      AND (${m.code} OR ${m.draftTitle} OR ${m.system})
    )
  )`
}

@Injectable()
export class SearchQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  async execute(actor: Subject, raw: string): Promise<SearchHitView[]> {
    const q = raw.trim()
    const scope = readScope(actor)
    if (!q || scope.kind === 'none') return []
    const m = matchersOf(q)
    const visible = visibleWhere(scope, m)

    const ids = await this.db.client.$queryRaw<{ id: string; discarded: boolean }[]>`
      SELECT a.id, (${DISCARDED}) AS discarded FROM artifact a
      WHERE ${visible}
      ORDER BY (${m.code}) DESC, a.updated_at DESC
      LIMIT ${SEARCH_LIMIT}`
    if (ids.length === 0) return []

    const rows = await this.db.client.artifact.findMany({
      where: { id: { in: ids.map((r) => r.id) } },
      include: summaryInclude,
    })
    const order = new Map(ids.map((r, i) => [r.id, i]))
    const discarded = new Set(ids.filter((r) => r.discarded).map((r) => r.id))
    return rows
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      .flatMap((row) => {
        const view =
          summarizeArtifact(actor, row) ?? this.reviewProgressHit(actor, row, discarded.has(row.id))
        return view
          ? [
              {
                code: view.code,
                title: view.title,
                type: view.type,
                status: view.status,
                needsReview: view.needsReview,
                href: webLinks.artifact(view.type, view.code),
              },
            ]
          : []
      })
  }

  /** 영업은 결재 요청 이후 리뷰·평가를 ID·제목·진행 상태로만 찾는다(005 FR-031·FR-035, 006 FR-046) */
  private reviewProgressHit(
    actor: Subject,
    row: Parameters<typeof summarizeArtifact>[1],
    discarded: boolean,
  ) {
    if (row.type !== 'REV' && row.type !== 'CMP') return null
    const divisions = row.divisions.map((d) => d.division.code as DivisionCode)
    const shown = progressVersionOf(actor, divisions, { discarded, versions: row.versions })
    if (!shown) return null
    return { code: row.code, title: shown.title, type: row.type, status: shown.status, needsReview: false }
  }
}
