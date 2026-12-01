import { z } from 'zod'
import type { Database } from '../../../../shared/prisma/transaction.js'
import type { ProjectService } from '../../../taxonomy/index.js'
import { divisionCode, RESULT_MAX, type ToolSpec } from './tool-kit.js'

export const proposeScopeInput = z.object({
  divisionCode: divisionCode.describe('list_divisions 결과의 부문 코드'),
  projectCode: z.string().max(20).optional().describe('find_projects 결과의 프로젝트 코드(같은 부문)'),
  newProjectName: z.string().max(80).optional().describe('맞는 프로젝트가 없으면 새 프로젝트 이름 제안'),
  reason: z.string().min(1).max(300).describe('추정 근거 한두 문장'),
})
export type ProposedScope = z.infer<typeof proposeScopeInput>

export function listDivisions(db: Database, projects: ProjectService): ToolSpec<Record<string, never>> {
  return {
    name: 'list_divisions',
    description: '요청자가 볼 수 있는 사업부문 목록(코드·이름)',
    input: z.object({}).strict(),
    run: async (_input, ctx) => {
      const readable = projects.readableDivisions(ctx.actor)
      const rows = await db.client.division.findMany({
        where: readable ? { code: { in: readable } } : {},
        orderBy: { sortOrder: 'asc' },
        select: { code: true, name: true },
      })
      return { output: { divisions: rows }, citations: [] }
    },
  }
}

export function findProjects(
  projects: ProjectService,
): ToolSpec<{ query?: string | undefined; divisionCode?: string | undefined }> {
  return {
    name: 'find_projects',
    description: '진행 중 프로젝트 찾기(이름·코드 검색, 부문 거르기). 결과: 부문·코드·이름·기간·관련 시스템',
    input: z.object({
      query: z.string().max(100).optional(),
      divisionCode: divisionCode.optional(),
    }),
    run: async (input, ctx) => {
      const page = await projects.list(ctx.actor, {
        ...(input.query ? { q: input.query } : {}),
        ...(input.divisionCode ? { divisionCode: input.divisionCode } : {}),
        status: 'active',
        page: 1,
        limit: RESULT_MAX,
      })
      const visible = page.items.filter((p) => !ctx.gate.blocked([p.division]))
      return {
        output: {
          projects: visible.map((p) => ({
            division: p.division,
            code: p.code,
            name: p.name,
            period: [p.startsOn, p.endsOn],
            systems: p.systems.map((s) => s.name),
            description: p.description,
          })),
        },
        citations: [],
        excluded: page.items.length - visible.length,
        truncated: page.total > page.items.length,
      }
    },
  }
}
