import { SECTION_TITLES } from '../catalog.js'
import { childIds, type Component, type SurfaceDataIndex } from '../component.js'

/** 주장 목록이 놓인 구역에 맞는 기본 제목(너비 우선으로 처음 만난 주장의 구역) */
export function defaultTitle(
  byId: ReadonlyMap<string, Component>,
  id: string,
  data: SurfaceDataIndex,
): string {
  const queue = [id]
  const seen = new Set<string>()
  while (queue.length > 0) {
    const cur = byId.get(queue.shift() ?? '')
    if (!cur || seen.has(cur.id)) continue
    seen.add(cur.id)
    const key = cur.claims?.[0] ?? cur.claim
    const section = key ? data.claims[key]?.section : undefined
    if (section) return SECTION_TITLES[section]
    if (cur.component === 'Summary' || cur.component === 'VerifiedDial') return SECTION_TITLES.summary
    queue.push(...childIds(cur))
  }
  return SECTION_TITLES.summary
}

export const tabKey = (componentId: string, index: number): string => `${componentId}#${index}`

/** 검사에서 제목이 버려졌거나 없던 구획·탭에 기본 제목을 붙인다 */
export function fillDefaultTitles(
  components: readonly Component[],
  untitled: ReadonlySet<string>,
  data: SurfaceDataIndex,
): void {
  const byId = new Map(components.map((c) => [c.id, c]))
  for (const c of components) {
    if (c.component === 'Section' && (untitled.has(c.id) || !c.title) && c.child)
      c.title = defaultTitle(byId, c.child, data)
    c.tabs?.forEach((tab, i) => {
      if (untitled.has(tabKey(c.id, i)) || !tab.title) tab.title = defaultTitle(byId, tab.child, data)
    })
  }
}
