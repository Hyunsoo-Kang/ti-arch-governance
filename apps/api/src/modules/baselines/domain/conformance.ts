import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'
import type { Level } from './baseline-body.js'
import { buildRadar, type RadarSource } from './radar.js'

export interface ConformanceSource extends RadarSource {
  area: ArchitectArea
}

/** 기준선 대비 어긋남 한 건(data-model Conflict.technologyId·citation·level·versionLabel·division) */
export interface Conflict {
  technologyId: string
  citation: string
  level: Extract<Level, 'prohibited' | 'sunset'>
  versionLabel: string
  division: DivisionCode
  baseline: { code: string; versionNo: number; area: ArchitectArea; scope: DivisionCode[] }
}

/**
 * 적용 범위의 부문마다(전사 공통 포함) 기술 기준표와 같은 유효 항목 규칙으로 승인 기준선을 모으고, 고른 기술이
 * "금지"이거나 기한 지난 "퇴출 예정"인 항목을 돌려준다(004 FR-008, research D8). 영역은 구분하지 않는다.
 */
export function conformanceConflicts(
  sources: readonly ConformanceSource[],
  input: {
    divisions: readonly DivisionCode[]
    /** 판정 맥락의 고객사(053) */
    clientIds?: readonly string[]
    technologyIds: readonly string[]
    resolve: (technologyId: string) => string
    today: string
  },
): Conflict[] {
  const wanted = new Set(input.technologyIds.map(input.resolve))
  if (wanted.size === 0) return []
  const byCode = new Map(sources.map((s) => [s.code, s]))
  const result: Conflict[] = []
  const seen = new Set<string>()
  for (const division of [...new Set(input.divisions)]) {
    const entries =
      division === 'COMMON'
        ? buildRadar(
            sources.filter((s) => s.scope.includes('COMMON')),
            { division: null, resolve: input.resolve, today: input.today },
          )
        : buildRadar(sources, {
            division,
            clientIds: input.clientIds ?? [],
            resolve: input.resolve,
            today: input.today,
          })
    for (const entry of entries) {
      if (!wanted.has(entry.technologyId)) continue
      const retired = entry.level === 'prohibited' || (entry.level === 'sunset' && entry.sunsetPassed)
      if (!retired) continue
      const citation = `${entry.source.code}@v${entry.source.versionNo} #${entry.source.itemNo}`
      const key = `${division}|${citation}`
      if (seen.has(key)) continue
      seen.add(key)
      const source = byCode.get(entry.source.code)
      if (!source) continue
      result.push({
        technologyId: entry.technologyId,
        citation,
        level: entry.level as Conflict['level'],
        versionLabel: entry.versionLabel,
        division,
        baseline: { code: source.code, versionNo: source.versionNo, area: source.area, scope: source.scope },
      })
    }
  }
  return result
}
