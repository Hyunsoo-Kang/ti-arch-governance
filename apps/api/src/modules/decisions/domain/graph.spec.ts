import { describe, expect, it } from 'vitest'
import { buildGraph, chainOf, NODES_MAX, RELATED_MAX } from './graph.js'

const info = (codes: string[]) => new Map(codes.map((c) => [c, { title: `제목 ${c}`, status: 'approved' }]))

describe('결정 그래프(D12)', () => {
  it('대체 사슬을 앞뒤 전부 따라가고, 대체 간선은 대체한 쪽에서 대체된 쪽으로 간다', () => {
    const chain = new Map([
      ['ADR-0003', ['ADR-0002']],
      ['ADR-0002', ['ADR-0001']],
      ['ADR-0009', ['ADR-0008']],
    ])
    expect(chainOf('ADR-0002', chain)).toEqual(['ADR-0002', 'ADR-0001', 'ADR-0003'])
    const graph = buildGraph({
      focus: 'ADR-0002',
      chain,
      visible: info(['ADR-0001', 'ADR-0002', 'ADR-0003']),
      grounds: [],
      related: [],
    })
    expect(graph.nodes.map((n) => [n.id, n.focus])).toEqual([
      ['ADR-0002', true],
      ['ADR-0001', false],
      ['ADR-0003', false],
    ])
    expect(graph.edges).toEqual([
      { from: 'ADR-0002', to: 'ADR-0001', kind: 'supersedes' },
      { from: 'ADR-0003', to: 'ADR-0002', kind: 'supersedes' },
    ])
  })

  it('근거와 같은 기술 ADR을 잇고, 같은 기술은 10건까지·사슬에 있는 것은 뺀다', () => {
    const related = Array.from({ length: 15 }, (_, i) => `ADR-1${String(i).padStart(3, '0')}`)
    const graph = buildGraph({
      focus: 'ADR-0002',
      chain: new Map([['ADR-0002', ['ADR-0001']]]),
      visible: info(['ADR-0001', 'ADR-0002', ...related]),
      grounds: [{ id: 'BSL-TA-0001@v1 #2', kind: 'baseline-item', title: 'Kafka', status: 'standard' }],
      related: ['ADR-0001', ...related],
    })
    const shares = graph.edges.filter((e) => e.kind === 'shares-technology')
    expect(shares).toHaveLength(RELATED_MAX)
    expect(shares.some((e) => e.to === 'ADR-0001')).toBe(false)
    expect(graph.edges).toContainEqual({ from: 'ADR-0002', to: 'BSL-TA-0001@v1 #2', kind: 'grounds' })
  })

  it('볼 수 없는 사슬 노드는 제목·상태를 가리고, 볼 수 없는 같은 기술 ADR은 넣지 않는다', () => {
    const graph = buildGraph({
      focus: 'ADR-0002',
      chain: new Map([['ADR-0002', ['ADR-0001']]]),
      visible: info(['ADR-0002']),
      grounds: [],
      related: ['ADR-0050'],
    })
    expect(graph.nodes.find((n) => n.id === 'ADR-0001')).toMatchObject({
      accessible: false,
      title: null,
      status: null,
    })
    expect(graph.nodes.some((n) => n.id === 'ADR-0050')).toBe(false)
  })

  it('노드는 50개까지이고 잘린 노드로 가는 간선은 없다', () => {
    const chain = new Map(
      Array.from({ length: 70 }, (_, i) => [
        `ADR-${String(i + 1).padStart(4, '0')}`,
        [`ADR-${String(i).padStart(4, '0')}`],
      ]),
    )
    const graph = buildGraph({ focus: 'ADR-0035', chain, visible: new Map(), grounds: [], related: [] })
    expect(graph.nodes).toHaveLength(NODES_MAX)
    const ids = new Set(graph.nodes.map((n) => n.id))
    expect(graph.edges.every((e) => ids.has(e.from) && ids.has(e.to))).toBe(true)
  })
})
