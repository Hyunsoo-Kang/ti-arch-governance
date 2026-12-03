import type { DivisionCode } from '../../../../shared/authz/index.js'
import type { Database } from '../../../../shared/prisma/transaction.js'
import type { BaselineConformance } from '../../../baselines/index.js'
import type { ProjectView } from '../../../taxonomy/index.js'
import type { HubAdr, HubTechnology } from './hub-data.js'

type Levels = Awaited<ReturnType<BaselineConformance['levels']>>

function technologiesUsedBy(projectId: string, adrs: readonly HubAdr[]): Map<string, string[]> {
  const used = new Map<string, string[]>()
  for (const adr of adrs) {
    if (adr.projectId !== projectId || !adr.current) continue
    for (const id of adr.technologyIds) used.set(id, [...(used.get(id) ?? []), adr.code])
  }
  return used
}

async function levelsByDivision(
  baselines: BaselineConformance,
  projects: readonly ProjectView[],
  technologyIds: string[],
): Promise<Map<string, Levels>> {
  const byDivision = new Map<string, Levels>()
  for (const division of new Set(projects.map((p) => p.division))) {
    byDivision.set(
      division,
      await baselines.levels({ divisionCode: division as DivisionCode, technologyIds }),
    )
  }
  return byDivision
}

/** 프로젝트 ADR(현행)이 고른 기술 × 프로젝트 부문의 유효 기준선 수준(spec FR-007) */
export async function loadHubTechnologies(
  db: Database,
  baselines: BaselineConformance,
  projects: readonly ProjectView[],
  adrs: readonly HubAdr[],
): Promise<Map<string, HubTechnology[]>> {
  const result = new Map<string, HubTechnology[]>()
  const ids = [...new Set(adrs.filter((a) => a.current).flatMap((a) => a.technologyIds))]
  if (ids.length === 0) return result
  const technologies = await db.client.technology.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  })
  const names = new Map(technologies.map((t) => [t.id, t.name]))
  const byDivision = await levelsByDivision(baselines, projects, ids)
  for (const project of projects) {
    const levels = byDivision.get(project.division)
    const used = technologiesUsedBy(project.id, adrs)
    result.set(
      project.id,
      [...used].map(([id, codes]) => {
        const level = levels?.get(id)
        return {
          id,
          name: names.get(id) ?? id,
          level: level?.level ?? null,
          citation: level?.citation ?? null,
          sunsetOn: level?.sunsetOn ?? null,
          adrs: codes,
        }
      }),
    )
  }
  return result
}
