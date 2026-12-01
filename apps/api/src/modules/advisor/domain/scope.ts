/** 근거 우선순위(FR-032): 같은 프로젝트 → 프로젝트 관련 시스템 → 같은 부문 → 전사·다른 부문 */

export interface ScopeTarget {
  projectId: string | null
  projectSystemIds: readonly string[]
  divisionCode: string | null
}

export interface ScopedItem {
  projectId: string | null
  systemIds: readonly string[]
  divisionCodes: readonly string[]
}

export type ScopeRank = 0 | 1 | 2 | 3

export function scopeRank(item: ScopedItem, target: ScopeTarget): ScopeRank {
  if (target.projectId && item.projectId === target.projectId) return 0
  if (item.systemIds.some((id) => target.projectSystemIds.includes(id))) return 1
  if (target.divisionCode && item.divisionCodes.includes(target.divisionCode)) return 2
  return 3
}

/** 안정 정렬: 같은 순위 안에서는 원래 순서(검색 관련도)를 지킨다 */
export function byScope<T extends ScopedItem>(items: readonly T[], target: ScopeTarget): T[] {
  return items
    .map((item, index) => ({ item, index, rank: scopeRank(item, target) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((x) => x.item)
}
