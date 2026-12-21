import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import {
  type ArchitectArea,
  type ArtifactType,
  authorize,
  type DivisionCode,
  readScope,
  type Subject,
} from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { escapeLike, type TermHit, type TermNames } from '../../../shared/text/term-match.js'
import { type ProjectRefView, projectRefOf, projectSelect } from './artifact-views.js'
import { draftVisibility, filterConditions, scopeConditions } from './list-artifacts.query.js'

export interface ApprovedSearch {
  terms: readonly TermNames[]
  types: readonly ArtifactType[]
  divisionAnyOf?: DivisionCode[] | undefined
  /** `{부문}/{코드}` */
  project?: string | undefined
  architectArea?: ArchitectArea | undefined
}

/** 낱말에 맞은 현재 승인본 하나. hits는 낱말 순서대로 */
export interface ApprovedMatch {
  code: string
  type: ArtifactType
  versionNo: number
  title: string
  divisions: DivisionCode[]
  clients: { id: string; name: string }[]
  project: ProjectRefView | null
  hits: TermHit[]
}

const select = {
  id: true,
  code: true,
  type: true,
  architectArea: true,
  authorId: true,
  ownerId: true,
  approvedVersionNo: true,
  approvedTitle: true,
  divisions: { select: { division: { select: { code: true } } } },
  clients: { select: { client: { select: { id: true, name: true } } } },
  project: { select: projectSelect },
  versions: {
    where: { approvedAt: { not: null } },
    select: { versionNo: true, participants: { select: { userId: true } } },
  },
} as const satisfies Prisma.ArtifactSelect

type Row = Prisma.ArtifactGetPayload<{ select: typeof select }>

const containing = (names: TermNames) => names.map((n) => `%${escapeLike(n)}%`)
const startingWith = (names: TermNames) => names.map((n) => `${escapeLike(n.toUpperCase())}%`)
const inTitle = (names: TermNames) => Prisma.sql`COALESCE(
  a.approved_title ILIKE ANY(${containing(names)}::text[]) OR a.code LIKE ANY(${startingWith(names)}::text[]), false)`
const inText = (names: TermNames) =>
  Prisma.sql`COALESCE(a.approved_text ILIKE ANY(${containing(names)}::text[]), false)`

function matchOf(actor: Subject, row: Row, hits: TermHit[] | undefined): ApprovedMatch | null {
  const approved = row.versions.find((v) => v.versionNo === row.approvedVersionNo)
  if (!approved || !hits) return null
  const divisions = row.divisions.map((d) => d.division.code as DivisionCode)
  const readable = authorize(actor, 'artifact.read', {
    type: row.type,
    architectArea: row.architectArea,
    divisionCodes: divisions,
    authorId: row.authorId,
    ownerId: row.ownerId,
    participantIds: approved.participants.map((p) => p.userId),
    approved: true,
  })
  if (!readable) return null
  return {
    code: row.code,
    type: row.type,
    versionNo: approved.versionNo,
    title: row.approvedTitle ?? '',
    divisions,
    clients: row.clients.map((c) => c.client).sort((a, b) => a.name.localeCompare(b.name)),
    project: projectRefOf(row.project),
    hits,
  }
}

/**
 * 여러 낱말로 현재 승인본을 찾고 낱말마다 어디에 맞았는지 낸다(070). 순위는 쓰는 쪽이 정하므로 건수로 자르지 않는다 —
 * 최근 것만 남기면 낱말이 많이 맞은 오래된 문서가 점수를 받기 전에 빠진다.
 */
@Injectable()
export class SearchApprovedQuery {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** 만든 순서의 거꾸로(목록과 같다) */
  async execute(actor: Subject, input: ApprovedSearch): Promise<ApprovedMatch[]> {
    const scope = readScope(actor)
    if (scope.kind === 'none' || input.terms.length === 0 || input.types.length === 0) return []
    const hits = await this.hits(input)
    if (hits.size === 0) return []
    const rows = await this.db.client.artifact.findMany({
      where: {
        AND: [
          { id: { in: [...hits.keys()] } },
          ...filterConditions(input),
          ...scopeConditions(scope, draftVisibility(scope)),
        ],
      },
      select,
      orderBy: { id: 'desc' },
    })
    return rows.flatMap((row) => matchOf(actor, row, hits.get(row.id)) ?? [])
  }

  private async hits({ terms, types }: ApprovedSearch): Promise<Map<string, TermHit[]>> {
    const all = terms.flat()
    const rows = await this.db.client.$queryRaw<{ id: string; title: boolean[]; text: boolean[] }[]>`
      SELECT a.id, ARRAY[${Prisma.join(terms.map(inTitle))}] AS title, ARRAY[${Prisma.join(terms.map(inText))}] AS text
      FROM artifact a
      WHERE a.type::text = ANY(${[...types]}::text[]) AND a.lifecycle = 'active' AND a.approved_version_no IS NOT NULL
        AND (${inTitle(all)} OR ${inText(all)})`
    return new Map(
      rows.map((r) => [
        r.id,
        terms.map((_, i) => ({ title: r.title[i] ?? false, text: r.text[i] ?? false })),
      ]),
    )
  }
}
