import type { BaselineItem } from './baseline-body.js'
import { overlaps } from './version-range.js'

export type Origin = 'own' | 'inherited' | 'overridden' | 'added'

export interface EffectiveItem {
  item: BaselineItem
  origin: Origin
  /** 상속·재정의일 때 기반 쪽 항목 */
  base: BaselineItem | null
}

type Resolve = (technologyId: string) => string

const same = (a: BaselineItem, b: BaselineItem, resolve: Resolve) =>
  resolve(a.technologyId) === resolve(b.technologyId) &&
  overlaps({ min: a.minVersion, max: a.maxVersion }, { min: b.minVersion, max: b.maxVersion })

/**
 * 기반 기준선 항목에 자기 항목을 적용한 유효 항목(FR-010b, B7).
 * 같은 기술이고 범위가 겹치는 자기 항목은 기반 항목을 재정의하고, 아니면 추가 항목이다.
 * 순서는 기반 순서(재정의는 그 자리), 그 뒤에 추가 항목이다.
 */
export function effectiveItems(
  base: readonly BaselineItem[] | null,
  own: readonly BaselineItem[],
  resolve: Resolve,
): EffectiveItem[] {
  if (!base) return own.map((item) => ({ item, origin: 'own', base: null }))
  const placed = new Set<number>()
  const result: EffectiveItem[] = []
  for (const baseItem of base) {
    const overrider = own.find((o) => same(o, baseItem, resolve))
    if (!overrider) {
      result.push({ item: baseItem, origin: 'inherited', base: baseItem })
      continue
    }
    if (placed.has(overrider.no)) continue
    placed.add(overrider.no)
    result.push({ item: overrider, origin: 'overridden', base: baseItem })
  }
  for (const item of own) if (!placed.has(item.no)) result.push({ item, origin: 'added', base: null })
  return result
}

/** 기반 항목 하나를 자기 항목 둘 이상이 재정의하면 그 자기 항목 번호들(검토 요청 차단). */
export function overrideConflicts(
  base: readonly BaselineItem[],
  own: readonly BaselineItem[],
  resolve: Resolve,
): number[] {
  const nos = new Set<number>()
  for (const baseItem of base) {
    const overriders = own.filter((o) => same(o, baseItem, resolve))
    if (overriders.length > 1) for (const o of overriders) nos.add(o.no)
  }
  return [...nos].sort((a, b) => a - b)
}

/** 같은 기준선 안에서 같은 기술의 범위가 겹치는 항목 번호들(FR-009). */
export function overlappingItems(items: readonly BaselineItem[], resolve: Resolve): number[] {
  const nos = new Set<number>()
  items.forEach((a, i) =>
    items.slice(i + 1).forEach((b) => {
      if (same(a, b, resolve)) {
        nos.add(a.no)
        nos.add(b.no)
      }
    }),
  )
  return [...nos].sort((a, b) => a - b)
}
