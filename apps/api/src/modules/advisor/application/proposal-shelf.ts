import { Inject, Injectable } from '@nestjs/common'
import { type OutlineChapter, outlineChapters } from '@tig/rules'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { Subject } from '../../../shared/authz/index.js'
import { readTagged } from '../../../shared/json/stored.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ProjectPrinciplesQuery } from '../../principles/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { OUTLINE_SCHEMA, type OutlineBody } from '../domain/project-outline.js'
import { OutlineContentStore } from '../infrastructure/outline-content.store.js'
import { writesProposal } from './request-access.js'

export interface ProposalSummary {
  projectId: string
  code: string
  name: string
  division: string
  divisionName: string
  clientName: string | null
  closed: boolean
  canEdit: boolean
  started: boolean
  chapters: OutlineChapter[]
  /** 목차에 들어간 원칙 / 이 프로젝트에서 볼 수 있는 원칙 */
  placed: number
  principles: number
  updatedAt: string | null
  updatedBy: string | null
}

const select = {
  id: true,
  code: true,
  name: true,
  status: true,
  leadArchitectId: true,
  pmId: true,
  division: { select: { code: true, name: true } },
  client: { select: { name: true } },
  outline: { select: { body: true, updatedAt: true, updatedBy: true } },
} satisfies Prisma.ProjectSelect

/** 072 제안서 목록: 볼 수 있는 프로젝트의 제안서와 진행. 제안서는 프로젝트마다 하나다 */
@Injectable()
export class ProposalShelf {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ProjectPrinciplesQuery) private readonly principles: ProjectPrinciplesQuery,
    @Inject(OutlineContentStore) private readonly contents: OutlineContentStore,
  ) {}

  async list(
    actor: Subject,
    input: {
      q: string | undefined
      started: boolean | undefined
      projectId: string | undefined
      page: number
      limit: number
    },
  ): Promise<{ items: ProposalSummary[]; total: number; page: number; limit: number }> {
    const readable = this.projects.readableDivisions(actor)
    const q = input.q?.trim()
    const contains = { contains: q ?? '', mode: 'insensitive' as const }
    const where: Prisma.ProjectWhereInput = {
      ...(readable ? { division: { code: { in: readable } } } : {}),
      ...(input.projectId ? { id: input.projectId } : {}),
      ...(input.started === true ? { outline: { isNot: null } } : {}),
      // 끝난 프로젝트에 새 제안서를 권하지 않는다
      ...(input.started === false ? { outline: { is: null }, status: 'active' } : {}),
      ...(q ? { OR: [{ name: contains }, { code: contains }, { client: { name: contains } }] } : {}),
    }
    const [total, rows] = await Promise.all([
      this.db.client.project.count({ where }),
      this.db.client.project.findMany({
        where,
        select,
        orderBy:
          input.started === true
            ? [{ outline: { updatedAt: 'desc' } }, { id: 'asc' }]
            : [{ division: { sortOrder: 'asc' } }, { code: 'asc' }],
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
    ])
    const [pages, editors, principles] = await Promise.all([
      this.contents.pageCounts(rows.map((r) => r.id)),
      this.db.client.user.findMany({
        where: { id: { in: rows.flatMap((r) => (r.outline ? [r.outline.updatedBy] : [])) } },
        select: { id: true, name: true },
      }),
      Promise.all(rows.map((r) => this.principles.execute(actor, `${r.division.code}/${r.code}`))),
    ])
    const names = new Map(editors.map((e) => [e.id, e.name]))
    const items = rows.map((r, i): ProposalSummary => {
      const outline = r.outline ? readTagged<OutlineBody>(r.outline.body, OUTLINE_SCHEMA).rows : []
      const placed = new Set(outline.flatMap((row) => row.principles))
      const visible = principles[i] ?? []
      return {
        projectId: r.id,
        code: r.code,
        name: r.name,
        division: r.division.code,
        divisionName: r.division.name,
        clientName: r.client?.name ?? null,
        closed: r.status === 'closed',
        canEdit: writesProposal(actor, {
          division: r.division.code,
          leadArchitectId: r.leadArchitectId,
          pmId: r.pmId,
        }),
        started: r.outline !== null,
        chapters: outlineChapters(outline, (row) => pages.get(r.id)?.get(row.id) ?? 0),
        placed: visible.filter((p) => placed.has(p.code)).length,
        principles: visible.length,
        updatedAt: r.outline?.updatedAt.toISOString() ?? null,
        updatedBy: r.outline ? (names.get(r.outline.updatedBy) ?? null) : null,
      }
    })
    return { items, total, page: input.page, limit: input.limit }
  }
}
