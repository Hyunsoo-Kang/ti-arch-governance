import type { DivisionCode } from '../../../shared/authz/index.js'
import type { BaselineItem, Level } from './baseline-body.js'
import { overlaps, rangeLabel } from './version-range.js'

export interface RadarSource {
  code: string
  versionNo: number
  name: string
  scope: DivisionCode[]
  needsReview: boolean
  /** 기반 기준선 code(있으면) */
  baseCode: string | null
  items: readonly BaselineItem[]
}

export interface RadarEntry {
  technologyId: string
  categoryId: string
  level: Level
  versionLabel: string
  /** 허용 최소 버전(043 동향 요약을 잇는 데 쓴다) */
  minVersion: string | null
  /** 허용 최대 버전(045 설치 버전 판정) */
  maxVersion: string | null
  sunsetOn: string | null
  sunsetPassed: boolean
  specs: BaselineItem['specs']
  source: {
    code: string
    versionNo: number
    itemNo: number
    name: string
    scope: DivisionCode[]
    needsReview: boolean
  }
  overrides: { level: Level; citation: string } | null
  conflict: boolean
  conflictWith: string[]
}

type Resolve = (technologyId: string) => string

const sameItem = (a: BaselineItem, b: BaselineItem, resolve: Resolve) =>
  resolve(a.technologyId) === resolve(b.technologyId) &&
  overlaps({ min: a.minVersion, max: a.maxVersion }, { min: b.minVersion, max: b.maxVersion })

const scopesOverlap = (a: readonly DivisionCode[], b: readonly DivisionCode[]) =>
  a.includes('COMMON') || b.includes('COMMON') || a.some((d) => b.includes(d))

const appliesTo = (scope: readonly DivisionCode[], division: DivisionCode) =>
  scope.includes('COMMON') || scope.includes(division)

const citeOf = (source: RadarSource, item: BaselineItem) => `${source.code}@v${source.versionNo} #${item.no}`

/**
 * 기술 기준표(FR-024~FR-026a, B8). 각 기준선은 자기 항목만 낸다(상속 항목은 기반 쪽에서 나온다).
 * - 부문을 고르면 그 부문 기준선이 재정의한 기반 항목은 빠지고 재정의 값만 남는다.
 * - 상속 관계가 없고 범위가 겹치는 서로 다른 기준선에서 같은 기술이 다른 수준이면 충돌이다.
 */
export function buildRadar(
  sources: readonly RadarSource[],
  options: { division: DivisionCode | null; resolve: Resolve; today: string },
): RadarEntry[] {
  const { division, resolve, today } = options
  const included = division ? sources.filter((s) => appliesTo(s.scope, division)) : [...sources]
  const byCode = new Map(included.map((s) => [s.code, s]))
  const suppressed = new Set<string>()
  const overridesOf = new Map<string, { level: Level; citation: string }>()

  for (const child of included) {
    const base = child.baseCode ? byCode.get(child.baseCode) : undefined
    if (!base) continue
    for (const own of child.items) {
      const target = base.items.find((b) => sameItem(own, b, resolve))
      if (!target) continue
      overridesOf.set(citeOf(child, own), { level: target.level, citation: citeOf(base, target) })
      if (division) suppressed.add(citeOf(base, target))
    }
  }

  const entries = included.flatMap((source) =>
    source.items
      .filter((item) => !suppressed.has(citeOf(source, item)))
      .map((item): RadarEntry & { cite: string; sourceRef: RadarSource; itemRef: BaselineItem } => ({
        technologyId: resolve(item.technologyId),
        categoryId: item.categoryId,
        level: item.level,
        versionLabel: rangeLabel({ min: item.minVersion, max: item.maxVersion }),
        minVersion: item.minVersion,
        maxVersion: item.maxVersion,
        sunsetOn: item.sunsetOn,
        sunsetPassed: item.level === 'sunset' && item.sunsetOn !== null && item.sunsetOn < today,
        specs: item.specs,
        source: {
          code: source.code,
          versionNo: source.versionNo,
          itemNo: item.no,
          name: source.name,
          scope: source.scope,
          needsReview: source.needsReview,
        },
        overrides: overridesOf.get(citeOf(source, item)) ?? null,
        conflict: false,
        conflictWith: [],
        cite: citeOf(source, item),
        sourceRef: source,
        itemRef: item,
      })),
  )

  const related = (a: RadarSource, b: RadarSource) => a.baseCode === b.code || b.baseCode === a.code
  for (const [i, a] of entries.entries())
    for (const b of entries.slice(i + 1)) {
      if (a.sourceRef.code === b.sourceRef.code || a.level === b.level) continue
      if (related(a.sourceRef, b.sourceRef) || !scopesOverlap(a.sourceRef.scope, b.sourceRef.scope)) continue
      if (!sameItem(a.itemRef, b.itemRef, resolve)) continue
      a.conflict = b.conflict = true
      a.conflictWith.push(b.cite)
      b.conflictWith.push(a.cite)
    }

  return entries.map(({ cite: _cite, sourceRef: _source, itemRef: _item, ...entry }) => entry)
}
