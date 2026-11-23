import { DomainError } from '../../../shared/errors/domain-error.js'
import type { BaselineItem, CheckedItem } from './baseline-body.js'

/**
 * 새 항목에만 번호를 매긴다(FR-005, data-model Item.no·Baseline.nextItemNo).
 * 기존 번호는 그대로 두고, 지운 번호는 다시 쓰지 않는다. 모르는 번호·중복 번호는 거부한다.
 */
export function assignNumbers(
  items: readonly CheckedItem[],
  known: ReadonlySet<number>,
  nextNo: number,
): { items: BaselineItem[]; nextNo: number } {
  const seen = new Set<number>()
  let next = nextNo
  const numbered = items.map((item, index) => {
    if (item.no !== undefined) {
      if (!known.has(item.no) || seen.has(item.no))
        throw new DomainError('validation', '항목 번호 오류', {
          errors: [{ field: `items.${index}.no`, message: '알 수 없거나 겹치는 항목 번호입니다' }],
        })
      seen.add(item.no)
      return { ...item, no: item.no }
    }
    const no = next++
    seen.add(no)
    return { ...item, no }
  })
  return { items: numbered, nextNo: next }
}
