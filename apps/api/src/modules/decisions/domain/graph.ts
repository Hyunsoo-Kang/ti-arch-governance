/**
 * 결정 관계 보기 계산(004 FR-026, research D12). 순수 함수 — 조회는 응용 계층이 한다.
 * 중심 ADR에서 대체 사슬(앞뒤 전부), 근거, 같은 기술을 가진 승인 ADR(최대 10건)을 노드·간선으로 만든다.
 */

export const RELATED_MAX = 10
export const NODES_MAX = 50

export type GraphNodeKind = 'adr' | 'principle' | 'baseline-item'
export type GraphEdgeKind = 'supersedes' | 'grounds' | 'shares-technology'

export interface GraphNode {
  /** 산출물 코드 또는 기준선 항목 인용 */
  id: string
  kind: GraphNodeKind
  /** 볼 권한이 없으면 null */
  title: string | null
  status: string | null
  accessible: boolean
  focus: boolean
}

export interface GraphEdge {
  from: string
  to: string
  kind: GraphEdgeKind
}

export interface GraphAdrInfo {
  title: string
  status: string
}

export interface GraphInput {
  focus: string
  /** ADR 코드 → 그 ADR이 대체한 ADR 코드들 */
  chain: ReadonlyMap<string, readonly string[]>
  /** 볼 수 있는 ADR의 제목·상태. 없으면 볼 권한이 없는 노드로 가린다 */
  visible: ReadonlyMap<string, GraphAdrInfo>
  grounds: readonly { id: string; kind: 'principle' | 'baseline-item'; title: string; status: string }[]
  /** 같은 기술을 가진 승인 ADR 코드(가까운 순). 사슬에 이미 있으면 뺀다 */
  related: readonly string[]
}

/** 대체 관계를 양방향으로 따라 사슬 전체를 너비 우선으로 모은다(중심이 먼저) */
export function chainOf(focus: string, chain: ReadonlyMap<string, readonly string[]>): string[] {
  const neighbours = new Map<string, Set<string>>()
  const link = (a: string, b: string) => {
    neighbours.set(a, (neighbours.get(a) ?? new Set()).add(b))
    neighbours.set(b, (neighbours.get(b) ?? new Set()).add(a))
  }
  for (const [from, targets] of chain) for (const to of targets) link(from, to)
  const seen = [focus]
  const known = new Set(seen)
  for (let i = 0; i < seen.length; i++)
    for (const next of [...(neighbours.get(seen[i] ?? '') ?? [])].sort())
      if (!known.has(next)) {
        known.add(next)
        seen.push(next)
      }
  return seen
}

export function buildGraph(input: GraphInput): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const adrNode = (code: string): GraphNode => {
    const info = input.visible.get(code)
    return {
      id: code,
      kind: 'adr',
      title: info?.title ?? null,
      status: info?.status ?? null,
      accessible: info !== undefined,
      focus: code === input.focus,
    }
  }
  const nodes: GraphNode[] = []
  const add = (node: GraphNode) => {
    if (nodes.length < NODES_MAX && !nodes.some((n) => n.id === node.id)) nodes.push(node)
  }
  const chain = chainOf(input.focus, input.chain)
  for (const code of chain) add(adrNode(code))
  for (const g of input.grounds)
    add({ id: g.id, kind: g.kind, title: g.title, status: g.status, accessible: true, focus: false })
  const inChain = new Set(chain)
  const related = input.related
    .filter((code) => !inChain.has(code) && input.visible.has(code))
    .slice(0, RELATED_MAX)
  for (const code of related) add(adrNode(code))

  const kept = new Set(nodes.map((n) => n.id))
  const edges: GraphEdge[] = []
  for (const code of chain)
    for (const to of input.chain.get(code) ?? [])
      if (kept.has(code) && kept.has(to)) edges.push({ from: code, to, kind: 'supersedes' })
  for (const g of input.grounds)
    if (kept.has(g.id)) edges.push({ from: input.focus, to: g.id, kind: 'grounds' })
  for (const code of related)
    if (kept.has(code)) edges.push({ from: input.focus, to: code, kind: 'shares-technology' })
  return { nodes, edges }
}
