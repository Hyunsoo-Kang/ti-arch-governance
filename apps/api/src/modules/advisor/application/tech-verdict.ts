import type { DivisionCode } from '../../../shared/authz/index.js'
import { type BaselineConformance, levelKey } from '../../baselines/index.js'
import type { TechnologyService } from '../../taxonomy/index.js'
import { splitTechVersion } from '../domain/tech-name.js'

export type TechVerdict =
  'standard' | 'allowed' | 'assess' | 'sunset' | 'sunset_overdue' | 'forbidden' | 'unknown'

export function verdictOf(entry: { level: string; sunsetPassed: boolean } | undefined): TechVerdict {
  if (!entry) return 'unknown'
  if (entry.level === 'prohibited') return 'forbidden'
  if (entry.level === 'sunset') return entry.sunsetPassed ? 'sunset_overdue' : 'sunset'
  return entry.level as TechVerdict
}

export interface TechQuery {
  name: string
  /** 따로 준 버전. 없으면 이름 끝에서 뗀다 */
  version?: string | null | undefined
}

export interface TechJudgment {
  tech: { id: string; name: string } | undefined
  version: string | null
  entry:
    | {
        level: string
        citation: string
        sunsetOn: string | null
        sunsetPassed: boolean
        versionLabel: string
      }
    | undefined
  verdict: TechVerdict
  /** 버전 없이 물었는데 기준선 항목이 버전 범위를 가진다 — 판정이 모든 버전에 맞지는 않는다 */
  versionUnclear: boolean
}

/**
 * 기술(과 버전)을 부문 기준선과 대조한다(047). 버전이 있으면 그 버전을 덮는 항목으로 판정한다 —
 * "Java"의 첫 항목(17 이상 표준)이 아니라 "Java 8"을 덮는 항목(8 이하 금지)으로.
 * 카탈로그에 버전까지 든 이름(Windows Server 2019)이면 이름 전체를 기술로 보고 버전을 떼지 않는다.
 */
export async function judgeTechnologies(
  deps: { technologies: TechnologyService; baselines: BaselineConformance },
  divisionCode: DivisionCode,
  queries: readonly TechQuery[],
  /** 요청 프로젝트 고객사(053) — 그 고객사 기준선이 부문·공통보다 앞선다 */
  clientIds: readonly string[] = [],
): Promise<TechJudgment[]> {
  const parsed = queries.map((q) => ({
    raw: q.name.trim(),
    split: splitTechVersion(q.name),
    given: q.version,
  }))
  const matched = await deps.technologies.matchNames([
    ...new Set(parsed.flatMap((p) => [p.raw, p.split.name])),
  ])
  const resolved = parsed.map((p) => {
    const whole = matched.get(p.raw)
    const tech = whole ?? matched.get(p.split.name)
    const version = p.given?.trim() || (whole ? null : p.split.version)
    return { tech, version: version || null }
  })
  const ids = [...new Set(resolved.flatMap((r) => (r.tech ? [r.tech.id] : [])))]
  const pairs = resolved.flatMap((r) =>
    r.tech && r.version ? [{ technologyId: r.tech.id, version: r.version }] : [],
  )
  const [levels, at] = await Promise.all([
    deps.baselines.levels({ divisionCode, clientIds, technologyIds: ids }),
    deps.baselines.levelsAt({ divisionCode, clientIds, pairs }),
  ])
  return resolved.map(({ tech, version }) => {
    if (!tech) return { tech, version, entry: undefined, verdict: 'unknown', versionUnclear: false }
    const loose = levels.get(tech.id)
    const entry = version ? at.get(levelKey(tech.id, version)) : loose
    return {
      tech,
      version,
      entry,
      verdict: verdictOf(entry),
      versionUnclear: !version && (loose?.ranged ?? false),
    }
  })
}
