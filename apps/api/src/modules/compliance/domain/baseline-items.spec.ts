import { describe, expect, it } from 'vitest'
import { type ConflictLike, reconcileBaselineItems } from './baseline-items.js'
import { emptyItem, type ItemRow } from './cmp-body.js'

const T1 = '0190a0a0-0000-7000-8000-000000000001'
const T2 = '0190a0a0-0000-7000-8000-000000000002'
const T3 = '0190a0a0-0000-7000-8000-000000000003'
const conflict = (technologyId: string, citation: string): ConflictLike => ({
  technologyId,
  citation,
  level: 'prohibited',
  versionLabel: '모든 버전',
  division: 'FIN',
})
const none = () => undefined

describe('기준선 대조 번호 맞춤 (data-model cmp@1.baselineItems·cmp@1.items)', () => {
  it('같은 (기술, 인용) 쌍은 번호·판정을 유지하고, 새 쌍은 다음 번호를 받는다', () => {
    const first = reconcileBaselineItems({
      previous: [],
      nextNo: 1,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7'), conflict(T2, 'BSL-TA-0003@v2 #8')],
      candidates: none,
      items: [emptyItem('K-1')],
    })
    expect(first.baselineItems.map((b) => b.no)).toEqual([1, 2])
    expect(first.items.map((i) => i.key)).toEqual(['K-1', 'B-1', 'B-2'])
    const judged: ItemRow[] = first.items.map((i) =>
      i.key === 'B-2'
        ? { ...i, judgment: { value: 'noncompliant', note: '교체 계획 수립 중', citations: [] } }
        : i,
    )
    const second = reconcileBaselineItems({
      previous: first.baselineItems,
      nextNo: first.nextNo,
      conflicts: [conflict(T2, 'BSL-TA-0003@v2 #8'), conflict(T3, 'BSL-TA-0003@v2 #9')],
      candidates: none,
      items: judged,
    })
    expect(second.baselineItems.map((b) => [b.no, b.technologyId])).toEqual([
      [2, T2],
      [3, T3],
    ])
    expect(second.items.find((i) => i.key === 'B-2')?.judgment.value).toBe('noncompliant')
    expect(second.items.map((i) => i.key)).toEqual(['K-1', 'B-2', 'B-3'])
  })

  it('번호는 줄지 않는다: 가장 큰 번호가 사라져도 다시 쓰지 않는다', () => {
    const first = reconcileBaselineItems({
      previous: [],
      nextNo: 1,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7'), conflict(T2, 'BSL-TA-0003@v2 #8')],
      candidates: none,
      items: [],
    })
    const dropped = reconcileBaselineItems({
      previous: first.baselineItems,
      nextNo: first.nextNo,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7')],
      candidates: none,
      items: first.items,
    })
    const added = reconcileBaselineItems({
      previous: dropped.baselineItems,
      nextNo: dropped.nextNo,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7'), conflict(T3, 'BSL-TA-0003@v2 #9')],
      candidates: none,
      items: dropped.items,
    })
    expect(added.baselineItems.map((b) => b.no)).toEqual([1, 3])
  })

  it('ADR 예외 후보가 있으면 판정 초기값을 채우되, 이미 판정했으면 덮어쓰지 않는다', () => {
    const candidates = (tech: string) => (tech === T1 ? 'ADR-0004@v1' : undefined)
    const fresh = reconcileBaselineItems({
      previous: [],
      nextNo: 1,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7')],
      candidates,
      items: [],
    })
    expect(fresh.baselineItems[0]?.adrCandidate).toBe('ADR-0004@v1')
    expect(fresh.items[0]?.judgment.value).toBe('exception')
    expect(fresh.items[0]?.exception).toEqual({ kind: 'adr', adr: 'ADR-0004@v1' })
    const kept = reconcileBaselineItems({
      previous: fresh.baselineItems,
      nextNo: fresh.nextNo,
      conflicts: [conflict(T1, 'BSL-TA-0003@v2 #7')],
      candidates,
      items: [
        { ...emptyItem('B-1'), judgment: { value: 'noncompliant', note: '교체 예정입니다', citations: [] } },
      ],
    })
    expect(kept.items[0]?.judgment.value).toBe('noncompliant')
    expect(kept.items[0]?.exception).toBeNull()
  })
})
