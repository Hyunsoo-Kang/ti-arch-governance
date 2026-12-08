/** 근거 우선순위(FR-032): 같은 프로젝트 → 프로젝트 관련 시스템 → 같은 부문 → 전사·다른 부문 */

export interface ScopeTarget {
  projectId: string | null
  projectSystemIds: readonly string[]
  divisionCode: string | null
  /** 요청 프로젝트의 고객사(053). 그 고객사 원칙·기준선만 판정 근거, 다른 고객사 것은 참고 사례 */
  clientId?: string | null
}

export interface ScopedItem {
  projectId: string | null
  systemIds: readonly string[]
  divisionCodes: readonly string[]
  /** 고객사 범위 문서의 고객사(053) */
  clientIds?: readonly string[]
}

/** 맥락 밖 고객사의 문서인가(053): 고객사 범위인데 요청 고객사가 들어 있지 않다 → 참고 사례 */
export const isOtherClient = (item: Pick<ScopedItem, 'clientIds'>, target: Pick<ScopeTarget, 'clientId'>) =>
  (item.clientIds?.length ?? 0) > 0 && !(item.clientIds ?? []).includes(target.clientId ?? '')

export type ScopeRank = 0 | 1 | 2 | 3 | 4

export function scopeRank(item: ScopedItem, target: ScopeTarget): ScopeRank {
  // 다른 고객사 문서는 같은 부문이어도 맨 뒤(참고 사례)
  if (isOtherClient(item, target)) return 4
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
