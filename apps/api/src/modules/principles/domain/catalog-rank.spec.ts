import { describe, expect, it } from 'vitest'
import { firstRank, placeAfter, type Ranked } from './catalog-rank.js'

const items = (...ranks: [string, number][]): Ranked[] => ranks.map(([id, rank]) => ({ id, rank }))
const order = (list: Ranked[]) => [...list].sort((a, b) => a.rank - b.rank).map((r) => r.id)

describe('카탈로그 순위 (data-model.md Principle.catalogRank)', () => {
  it('처음 승인되면 영역의 맨 뒤에 붙는다', () => {
    expect(firstRank(null)).toBe(1)
    expect(firstRank(7.5)).toBe(8.5)
  })

  it('지정한 원칙 바로 뒤로 옮기고 다른 원칙의 순위는 건드리지 않는다', () => {
    const list = items(['a', 1], ['b', 2], ['c', 3], ['d', 4])
    const { rank, renumbered } = placeAfter(list, 'd', 'a')
    expect(renumbered).toBeNull()
    expect(order(list.map((r) => (r.id === 'd' ? { ...r, rank } : r)))).toEqual(['a', 'd', 'b', 'c'])
  })

  it('after가 없으면 맨 앞, 마지막 원칙 뒤면 맨 뒤로 간다', () => {
    const list = items(['a', 1], ['b', 2], ['c', 3])
    expect(placeAfter(list, 'c', null).rank).toBeLessThan(1)
    expect(placeAfter(list, 'a', 'c').rank).toBeGreaterThan(3)
  })

  it('보이지 않는 원칙은 지정한 원칙과 다음 원칙 사이에 그대로 남는다', () => {
    const list = items(['a', 1], ['hidden', 2], ['b', 3], ['x', 4])
    const { rank } = placeAfter(list, 'x', 'hidden')
    expect(order(list.map((r) => (r.id === 'x' ? { ...r, rank } : r)))).toEqual(['a', 'hidden', 'x', 'b'])
    const visibleAfterA = placeAfter(list, 'x', 'a').rank
    expect(order(list.map((r) => (r.id === 'x' ? { ...r, rank: visibleAfterA } : r)))).toEqual([
      'a',
      'x',
      'hidden',
      'b',
    ])
  })

  it('간격이 너무 좁아지면 영역 전체를 다시 번호 매긴다', () => {
    const list = items(['a', 1], ['b', 1 + 1e-10], ['x', 5])
    const { rank, renumbered } = placeAfter(list, 'x', 'a')
    expect(renumbered).toEqual(
      new Map([
        ['a', 1],
        ['b', 3],
      ]),
    )
    expect(rank).toBe(2)
  })

  it('없는 원칙 뒤로는 옮길 수 없다', () => {
    expect(() => placeAfter(items(['a', 1]), 'a', 'zzz')).toThrow()
  })
})
