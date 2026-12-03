import type { BaselineVerdict, Section } from '../advice.js'
import type { ActionName, ComponentName } from './catalog.js'

export type Tone = 'neutral' | 'info' | 'warning' | 'danger'

export interface PathBinding {
  '@path': string
}

/** 검사를 통과한 A2UI v1.0 컴포넌트(인접 목록 한 칸). 화면 DTO GovernanceComponentDto와 같은 모양 */
export interface Component {
  id: string
  component: ComponentName
  children?: string[]
  child?: string
  tabs?: { title: string; child: string }[]
  title?: string
  emphasis?: 'primary' | 'default' | 'subtle'
  tone?: Tone
  gap?: 'sm' | 'md' | 'lg'
  wrap?: boolean
  text?: string | PathBinding
  stats?: PathBinding
  claims?: string[]
  claim?: string
  variant?: string
  showQuestions?: boolean
  label?: string
  action?: { event: { name: ActionName; context?: { claims?: string[] } } }
}

export type ComponentProp = Exclude<keyof Component, 'id' | 'component'>

/** 검사기가 보는 주장 사실(화면 데이터의 부분집합) */
export interface SurfaceClaimFacts {
  section: Section
  stance?: 'recommend' | 'avoid' | 'consider' | undefined
  baselineVerdict?: BaselineVerdict | null | undefined
  technology?: { name: string } | undefined
}

export interface SurfaceDataIndex {
  scopeNote: string | null
  claims: Record<string, SurfaceClaimFacts>
  sections: Record<Section, string[]>
}

/** 컴포넌트가 가리키는 자식 id(그리는 순서) */
export function childIds(c: Component): string[] {
  if (c.children) return c.children
  if (c.child !== undefined) return [c.child]
  if (c.tabs) return c.tabs.map((t) => t.child)
  return []
}

/**
 * 없는 id를 가리키는 참조를 걷어 내고, 비게 된 묶음(Section·ActionBar·Tabs·Row·Column)을 없앤다. 바뀌지 않을 때까지 반복.
 * root는 비어도 남긴다(빈 배치 판단은 호출한 쪽).
 */
export function pruneDangling(components: readonly Component[]): Component[] {
  let list = components.map((c) => ({ ...c }))
  for (;;) {
    const ids = new Set(list.map((c) => c.id))
    let changed = false
    const next: Component[] = []
    for (const c of list) {
      if (c.children) {
        const kept = c.children.filter((id) => ids.has(id))
        if (kept.length !== c.children.length) {
          c.children = kept
          changed = true
        }
        if (kept.length === 0 && c.id !== 'root') {
          changed = true
          continue
        }
      }
      if ((c.child !== undefined && !ids.has(c.child)) || (c.component === 'Section' && !c.child)) {
        changed = true
        continue
      }
      if (c.tabs) {
        const kept = c.tabs.filter((t) => ids.has(t.child))
        if (kept.length !== c.tabs.length) {
          c.tabs = kept
          changed = true
        }
        if (kept.length === 0) {
          changed = true
          continue
        }
        // 탭이 하나만 남으면 탭이 아니라 그냥 묶음으로 보인다
        if (kept.length === 1 && kept[0]) {
          next.push({ id: c.id, component: 'Column', children: [kept[0].child] })
          changed = true
          continue
        }
      }
      next.push(c)
    }
    list = next
    if (!changed) return list
  }
}
