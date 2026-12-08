import { LEVELS, type BaselineLevel } from '@/shared/ui/level-badge'

/** 기준표 카드 하나(기술 × 수준 × 버전 범위, 소분류마다) */
export interface RadarRule {
  /** 표 카드·패널이 쓰는 열쇠 */
  groupId: string
  technologyId: string
  name: string
  level: BaselineLevel
  versionLabel: string
  /** 대분류 이름 */
  sector: string
  conflict: boolean
}

/** 레이더 점 하나 = 기술 하나 */
export interface RadarItem {
  /** 기술 id */
  id: string
  technologyId: string
  name: string
  /** 이 기술 규칙 중 가장 권하는 수준 — 점이 놓이는 고리 */
  level: BaselineLevel
  versionLabel: string
  sector: string
  /** 기준선끼리 다른 수준으로 부딪힌다 */
  conflict: boolean
  /** 가장 권하는 규칙의 카드 — 점을 누르면 패널이 이 카드로 열린다 */
  groupId: string
  /** 이 기술의 모든 규칙(권하는 순) — 버전 사다리 */
  rules: RadarRule[]
}

const rank = (level: BaselineLevel) => LEVELS.indexOf(level)

/**
 * 049 같은 기술은 레이더에 한 번만: 버전·기준선·소분류마다 나뉜 카드를 기술로 묶고,
 * 가장 권하는 수준의 고리·대분류에 놓는다(Java 17 표준 + Java 8 금지 → 표준 고리의 Java 하나).
 * 옛 버전의 위험은 점의 붉은 물결(설치 경고)과 패널의 버전 사다리로 보인다
 */
export function mergeByTechnology(rules: readonly RadarRule[]): RadarItem[] {
  const byTech = new Map<string, RadarRule[]>()
  for (const rule of rules) byTech.set(rule.technologyId, [...(byTech.get(rule.technologyId) ?? []), rule])
  return [...byTech.values()].flatMap((list) => {
    const sorted = [...list].sort((a, b) => rank(a.level) - rank(b.level))
    const best = sorted[0]
    if (!best) return []
    return [
      {
        id: best.technologyId,
        technologyId: best.technologyId,
        name: best.name,
        level: best.level,
        versionLabel: best.versionLabel,
        sector: best.sector,
        conflict: sorted.some((r) => r.conflict),
        groupId: best.groupId,
        rules: sorted,
      },
    ]
  })
}
