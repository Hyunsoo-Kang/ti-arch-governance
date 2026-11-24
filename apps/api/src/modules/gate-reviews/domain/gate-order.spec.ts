import { describe, expect, it } from 'vitest'
import { pendingPreviousGates } from './gate-order.js'

const gates = [
  { id: 'a', name: '착수', sortOrder: 1, skippable: false, active: true },
  { id: 'b', name: '분석', sortOrder: 2, skippable: true, active: true },
  { id: 'c', name: '설계', sortOrder: 3, skippable: false, active: true },
  { id: 'd', name: '오픈 전', sortOrder: 4, skippable: false, active: true },
]

describe('앞 게이트 판정 (FR-008)', () => {
  it('앞 순서의 건너뛸 수 없는 게이트가 통과되지 않았으면 남는다', () => {
    expect(pendingPreviousGates(gates, 'c', new Set()).map((g) => g.name)).toEqual(['착수'])
    expect(pendingPreviousGates(gates, 'c', new Set(['a']))).toEqual([])
    expect(pendingPreviousGates(gates, 'd', new Set(['a'])).map((g) => g.name)).toEqual(['설계'])
  })

  it('사용 중지 게이트와 첫 게이트는 막지 않는다', () => {
    expect(
      pendingPreviousGates(
        gates.map((g) => (g.id === 'a' ? { ...g, active: false } : g)),
        'c',
        new Set(),
      ),
    ).toEqual([])
    expect(pendingPreviousGates(gates, 'a', new Set())).toEqual([])
  })

  it('순서가 바뀌면 바뀐 순서로 판정한다', () => {
    const swapped = gates.map((g) => (g.id === 'a' ? { ...g, sortOrder: 5 } : g))
    expect(pendingPreviousGates(swapped, 'c', new Set())).toEqual([])
  })
})
