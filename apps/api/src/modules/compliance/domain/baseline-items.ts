import type { DivisionCode } from '../../../shared/authz/index.js'
import { type BaselineItem, bKey, emptyItem, type ItemRow, isBaselineKey } from './cmp-body.js'

/** 기준선 대비 어긋남(BaselineConformance.check 결과의 필요한 부분) */
export interface ConflictLike {
  technologyId: string
  citation: string
  level: 'prohibited' | 'sunset'
  versionLabel: string
  division: DivisionCode
}

const pairKey = (technologyId: string, citation: string): string => `${technologyId}|${citation}`

/** 예외 후보 판정 의견(사람이 저장해야 확정, FR-021) */
export const adrCandidateNote = (adr: string): string => `${adr}에서 이 어긋남을 예외로 채택함`

/**
 * 기준선 대조 항목 번호 맞춤(research C9, FR-020·FR-021).
 * - (기술, 인용) 쌍이 같으면 번호와 판정을 유지한다.
 * - 사라진 쌍은 버리고, 새 쌍은 다음 번호를 받는다. 번호는 줄지 않는다.
 * - ADR 예외 후보가 있으면 적고, 판정이 비어 있으면 "예외 승인 + ADR 인용"으로 채운다(이미 판정했으면 덮어쓰지 않음).
 */
export function reconcileBaselineItems(input: {
  previous: readonly BaselineItem[]
  nextNo: number
  conflicts: readonly ConflictLike[]
  candidates: (technologyId: string, citation: string) => string | undefined
  items: readonly ItemRow[]
}): { baselineItems: BaselineItem[]; nextNo: number; items: ItemRow[] } {
  const previous = new Map(input.previous.map((b) => [pairKey(b.technologyId, b.citation), b]))
  let next = Math.max(input.nextNo, ...input.previous.map((b) => b.no + 1), 1)
  const seen = new Set<string>()
  const baselineItems: BaselineItem[] = []
  for (const c of input.conflicts) {
    const key = pairKey(c.technologyId, c.citation)
    if (seen.has(key)) continue
    seen.add(key)
    const no = previous.get(key)?.no ?? next++
    const adr = input.candidates(c.technologyId, c.citation)
    baselineItems.push({
      no,
      technologyId: c.technologyId,
      citation: c.citation,
      level: c.level,
      versionLabel: c.versionLabel,
      division: c.division,
      ...(adr ? { adrCandidate: adr } : {}),
    })
  }
  baselineItems.sort((a, b) => a.no - b.no)
  const byKey = new Map(input.items.map((i) => [i.key, i]))
  const items: ItemRow[] = [
    ...input.items.filter((i) => !isBaselineKey(i.key)),
    ...baselineItems.map((b) => {
      const existing = byKey.get(bKey(b.no))
      const item = existing ?? emptyItem(bKey(b.no))
      if (!b.adrCandidate || item.judgment.value !== null) return item
      return {
        ...item,
        judgment: { ...item.judgment, value: 'exception' as const, note: adrCandidateNote(b.adrCandidate) },
        exception: { kind: 'adr' as const, adr: b.adrCandidate },
      }
    }),
  ]
  return { baselineItems, nextNo: next, items }
}
