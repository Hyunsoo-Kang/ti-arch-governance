/** 쪽 번호를 뺀 조건이 기본값과 다른지 */
export function hasFilters<T extends { page: number }>(filters: T, defaults: T): boolean {
  return JSON.stringify({ ...filters, page: 1 }) !== JSON.stringify({ ...defaults, page: 1 })
}
