import { LIMITS } from '../catalog.js'
import { childIds, type Component, pruneDangling } from '../component.js'
import type { DropTally } from './drop-tally.js'

/** root부터 앞 순서(그리는 순서)로 */
export function preorder(components: readonly Component[]): Component[] {
  const byId = new Map(components.map((c) => [c.id, c]))
  const out: Component[] = []
  const seen = new Set<string>()
  const visit = (id: string) => {
    const c = byId.get(id)
    if (!c || seen.has(id)) return
    seen.add(id)
    out.push(c)
    for (const child of childIds(c)) visit(child)
  }
  visit('root')
  return out
}

/** root에서 내려가며 순환·여러 부모는 끊고(bad_reference), 깊이 한도를 넘는 가지는 자른다 */
function walkFromRoot(
  byId: ReadonlyMap<string, Component>,
  tally: DropTally,
): { visited: Set<string>; cut: Set<string> } {
  const visited = new Set<string>()
  const cut = new Set<string>()
  const walk = (c: Component, depth: number, ancestors: ReadonlySet<string>) => {
    visited.add(c.id)
    const keep = (child: string): boolean => {
      if (ancestors.has(child) || child === c.id || visited.has(child)) {
        tally.add('bad_reference')
        return false
      }
      if (depth + 1 > LIMITS.depth) {
        cut.add(child)
        return false
      }
      return true
    }
    const descend = (child: string) => {
      const next = byId.get(child)
      if (next) walk(next, depth + 1, new Set([...ancestors, c.id]))
    }
    const keepAndDescend = (child: string): boolean => {
      const ok = keep(child)
      if (ok) descend(child)
      return ok
    }
    if (c.children) c.children = c.children.filter(keepAndDescend)
    else if (c.child !== undefined) {
      if (!keepAndDescend(c.child)) delete c.child
    } else if (c.tabs) c.tabs = c.tabs.filter((tab) => keepAndDescend(tab.child))
  }
  const root = byId.get('root')
  if (root) walk(root, 1, new Set())
  return { visited, cut }
}

function descendantsOf(
  starts: Iterable<string>,
  byId: ReadonlyMap<string, Component>,
  stopAt: ReadonlySet<string>,
): Set<string> {
  const found = new Set<string>()
  const pending = [...starts]
  while (pending.length > 0) {
    const id = pending.pop() ?? ''
    if (found.has(id) || stopAt.has(id)) continue
    found.add(id)
    const c = byId.get(id)
    if (c) pending.push(...childIds(c))
  }
  return found
}

/** 나무 모양을 강제한다. 깊이로 잘린 가지는 limit, 그 밖에 닿지 않는 것은 bad_reference */
export function enforceTree(components: Component[], tally: DropTally): Component[] {
  const byId = new Map(components.map((c) => [c.id, c]))
  const { visited, cut } = walkFromRoot(byId, tally)
  const tooDeep = descendantsOf(cut, byId, visited)
  for (const c of components) if (!visited.has(c.id)) tally.add(tooDeep.has(c.id) ? 'limit' : 'bad_reference')
  return pruneDangling(components.filter((c) => visited.has(c.id)))
}
