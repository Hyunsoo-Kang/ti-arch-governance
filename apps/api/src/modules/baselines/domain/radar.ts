import type { DivisionCode } from '../../../shared/authz/index.js'
import type { BaselineItem, Level } from './baseline-body.js'
import { overlaps, rangeLabel } from './version-range.js'

export interface RadarSource {
  code: string
  versionNo: number
  name: string
  scope: DivisionCode[]
  /** 고객사 범위 기준선의 고객사(053). 비면 부문·전사 공통 기준선 */
  clientIds?: readonly string[]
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
    /** 고객사 기준선이면 true(053) — 판정에서 부문·공통 항목보다 앞선다 */
    client: boolean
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

const isClient = (s: RadarSource) => (s.clientIds?.length ?? 0) > 0

/** 맥락(부문·고객사)에 적용되는 기준선(053): 고객사 기준선은 맥락 고객사가 있을 때만, 같은 부문의 다른 고객사는 아니다 */
const appliesIn = (s: RadarSource, division: DivisionCode, clientIds: readonly string[]) =>
  isClient(s) ? (s.clientIds ?? []).some((id) => clientIds.includes(id)) : appliesTo(s.scope, division)

/** 충돌을 따질 범위 겹침: 고객사 기준선은 같은 고객사끼리만 겹치고, 부문·공통과는 겹치지 않는다(좁은 범위가 이긴다) */
const sourcesOverlap = (a: RadarSource, b: RadarSource) => {
  if (isClient(a) || isClient(b))
    return isClient(a) && isClient(b) && (a.clientIds ?? []).some((id) => (b.clientIds ?? []).includes(id))
  return scopesOverlap(a.scope, b.scope)
}

const citeOf = (source: RadarSource, item: BaselineItem) => `${source.code}@v${source.versionNo} #${item.no}`

/**
 * 기술 기준표(FR-024~FR-026a, B8). 각 기준선은 자기 항목만 낸다(상속 항목은 기반 쪽에서 나온다).
 * - 부문을 고르면 그 부문 기준선이 재정의한 기반 항목은 빠지고 재정의 값만 남는다.
 * - 상속 관계가 없고 범위가 겹치는 서로 다른 기준선에서 같은 기술이 다른 수준이면 충돌이다.
 * - 고객사 맥락(053)이면 그 고객사 기준선이 함께 들고, 고객사 항목이 같은 기술의 부문·공통 항목을 가린다.
 */
export function buildRadar(
  sources: readonly RadarSource[],
  options: {
    division: DivisionCode | null
    /** 판정 맥락의 고객사(053). 부문을 고를 때만 쓴다 */
    clientIds?: readonly string[]
    resolve: Resolve
    today: string
  },
): RadarEntry[] {
  const { division, resolve, today } = options
  const clientIds = options.clientIds ?? []
  const included = division ? sources.filter((s) => appliesIn(s, division, clientIds)) : [...sources]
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
  // 고객사 맥락: 고객사 항목이 있는 기술의 부문·공통 항목은 가린다(좁은 범위가 이긴다)
  if (division)
    for (const narrow of included.filter(isClient))
      for (const own of narrow.items)
        for (const broad of included.filter((s) => !isClient(s)))
          for (const target of broad.items.filter((b) => sameItem(own, b, resolve)))
            suppressed.add(citeOf(broad, target))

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
          client: isClient(source),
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
      if (related(a.sourceRef, b.sourceRef) || !sourcesOverlap(a.sourceRef, b.sourceRef)) continue
      if (!sameItem(a.itemRef, b.itemRef, resolve)) continue
      a.conflict = b.conflict = true
      a.conflictWith.push(b.cite)
      b.conflictWith.push(a.cite)
    }

  return entries.map(({ cite: _cite, sourceRef: _source, itemRef: _item, ...entry }) => entry)
}
