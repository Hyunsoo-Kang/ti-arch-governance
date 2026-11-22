import type { BaselineItem } from './baseline-body.js'

/** 퇴출 기한이 지난 항목(FR-006b): 퇴출 예정이고 기한 < 오늘(KST), 아직 알리지 않은 것 */
export function overdueItems(
  items: readonly BaselineItem[],
  today: string,
  notified: ReadonlySet<number>,
): BaselineItem[] {
  return items.filter(
    (item) =>
      item.level === 'sunset' && item.sunsetOn !== null && item.sunsetOn < today && !notified.has(item.no),
  )
}
