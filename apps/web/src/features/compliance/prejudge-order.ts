export type PrejudgeOrder = 'items' | 'lowFirst'

/** 신뢰도 낮은 것부터(011 US4): 제안이 없는 항목은 뒤로, 같은 신뢰도는 원래 순서 */
export function orderBySuggestion<T extends { key: string }>(
  items: readonly T[],
  suggestions: ReadonlyMap<string, { confidence: number }>,
  order: PrejudgeOrder,
): T[] {
  if (order === 'items' || suggestions.size === 0) return [...items]
  const confidence = (item: T) => suggestions.get(item.key)?.confidence ?? Number.POSITIVE_INFINITY
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => confidence(a.item) - confidence(b.item) || a.index - b.index)
    .map(({ item }) => item)
}
