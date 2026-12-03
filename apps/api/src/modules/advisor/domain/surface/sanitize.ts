import {
  COMPONENT_ID,
  COMPONENTS,
  CONTAINERS,
  CONTENT,
  LIMITS,
  PLACEMENT,
  SECTION_TITLES,
} from './catalog.js'
import { childIds, type Component, pruneDangling, type SurfaceDataIndex } from './component.js'
import { checkComponent, type CheckContext } from './sanitize/check-component.js'
import { allKeys, shownKeys } from './sanitize/claims.js'
import { DropTally, type Dropped } from './sanitize/drop-tally.js'
import { isComponentName, isRecord } from './sanitize/guards.js'
import { technologyNames } from './sanitize/label.js'
import { defaultTitle, fillDefaultTitles } from './sanitize/titles.js'
import { enforceTree, preorder } from './sanitize/tree.js'

export { checkLabel, technologyNames } from './sanitize/label.js'
export { allKeys, claimFits, placedKeys, shownKeys } from './sanitize/claims.js'
export { preorder } from './sanitize/tree.js'
export { PLACEMENT }
export type { Dropped }

export interface SanitizeResult {
  components: Component[]
  dropped: Dropped
  fallback: null | 'empty' | 'invalid'
}

/** 시스템이 화면 구성을 위해 아껴 두는 칸(root 감싸기 1 + 나머지 항목 2) */
const RESERVED = 3
const ENTRY_CAP = LIMITS.components - RESERVED

const entryList = (raw: unknown): unknown[] | null => {
  const list: unknown = isRecord(raw) ? raw['components'] : raw
  return Array.isArray(list) ? (list as unknown[]) : null
}

/** 입력에 나온 id 전부(버려진 것 포함). 없는 id를 가리킨 것과 버린 것을 가리킨 것을 나눠 세려고 */
function declaredIds(list: readonly unknown[]): Set<string> {
  const known = new Set<string>()
  for (const entry of list) if (isRecord(entry) && typeof entry['id'] === 'string') known.add(entry['id'])
  return known
}

function checkEntries(list: readonly unknown[], ctx: CheckContext): Map<string, Component> {
  const byId = new Map<string, Component>()
  const ids = new Set<string>()
  for (const entry of list) {
    if (!isRecord(entry) || typeof entry['id'] !== 'string' || !COMPONENT_ID.test(entry['id'])) {
      ctx.tally.add('bad_reference')
      continue
    }
    const id = entry['id']
    if (ids.has(id)) {
      ctx.tally.add('bad_reference')
      continue
    }
    ids.add(id)
    const name = entry['component']
    if (!isComponentName(name) || COMPONENTS[name].systemOnly) {
      ctx.tally.add('unknown_component')
      continue
    }
    const checked = checkComponent(entry, id, name, ctx)
    if (checked) byId.set(id, checked)
  }
  return byId
}

function keepOnlyButtonsInActionBars(byId: ReadonlyMap<string, Component>, tally: DropTally): void {
  for (const c of byId.values())
    if (c.component === 'ActionBar' && c.children) {
      const kept = c.children.filter((id) => !byId.has(id) || byId.get(id)?.component === 'Button')
      tally.add('bad_reference', c.children.length - kept.length)
      c.children = kept
    }
}

function countUndeclaredReferences(
  components: Iterable<Component>,
  declared: ReadonlySet<string>,
  tally: DropTally,
): void {
  for (const c of components) tally.add('bad_reference', childIds(c).filter((id) => !declared.has(id)).length)
}

/** 같은 주장은 처음 나온 곳에만(놓임·대체 비교·강조를 따로 센다) */
function keepFirstClaimOccurrence(components: Component[], tally: DropTally): Component[] {
  const placed = new Set<string>()
  const compared = new Set<string>()
  const highlighted = new Set<string>()
  const removed = new Set<string>()
  for (const c of preorder(components)) {
    if (c.claims) {
      const seen = PLACEMENT.has(c.component) ? placed : compared
      const kept = c.claims.filter((k) => !seen.has(k))
      tally.add('duplicate_claim', c.claims.length - kept.length)
      kept.forEach((k) => seen.add(k))
      c.claims = kept
      if (kept.length === 0) removed.add(c.id)
    }
    if (c.component === 'Highlight' && c.claim) {
      if (highlighted.has(c.claim)) {
        tally.add('duplicate_claim')
        removed.add(c.id)
      }
      highlighted.add(c.claim)
    }
  }
  return pruneDangling(components.filter((c) => !removed.has(c.id)))
}

function idAllocator(components: readonly Component[]): (base: string) => string {
  const taken = new Set(components.map((c) => c.id))
  return (base) => {
    let n = 0
    let id = base
    while (taken.has(id)) id = `${base}_${++n}`
    taken.add(id)
    return id
  }
}

const findRoot = (components: readonly Component[]): Component | undefined =>
  components.find((c) => c.id === 'root')

/** root가 묶음이 아니면 Column으로 감싼다(나머지 항목을 root 아래에 붙이려고) */
function ensureContainerRoot(components: Component[], freshId: (base: string) => string): Component[] {
  const root = findRoot(components)
  if (!root || CONTAINERS.has(root.component)) return components
  const moved = freshId('root_body')
  root.id = moved
  return [{ id: 'root', component: 'Column', children: [moved] }, ...components]
}

/** 제목 있는 구획 밖의 내용 블록은 기본 제목 구획으로 감싼다(읽기 순서·제목, FR-015) */
function wrapUntitledContent(
  components: Component[],
  data: SurfaceDataIndex,
  freshId: (base: string) => string,
  tally: DropTally,
): Component[] {
  const byId = new Map(components.map((c) => [c.id, c]))
  const wrapperOf = new Map<string, string>()
  const excess = new Set<string>()
  let budget = LIMITS.components - components.length - 2
  const walk = (c: Component, titled: boolean) => {
    const inside = titled || c.component === 'Section' || c.component === 'Tabs'
    for (const id of childIds(c)) {
      const child = byId.get(id)
      if (!child) continue
      if (!inside && CONTENT.has(child.component)) {
        if (budget > 0) {
          budget--
          wrapperOf.set(id, freshId(`${id.slice(0, 30)}_sec`))
        } else excess.add(id)
        continue
      }
      walk(child, inside)
    }
  }
  const root = byId.get('root')
  if (root) walk(root, false)
  tally.add('limit', excess.size)
  const swap = (id: string) => wrapperOf.get(id) ?? id
  for (const c of components) {
    if (c.children) c.children = c.children.map(swap)
    if (c.child !== undefined) c.child = swap(c.child)
  }
  const wrappers: Component[] = [...wrapperOf].map(([id, section]) => ({
    id: section,
    component: 'Section',
    title: defaultTitle(byId, id, data),
    child: id,
  }))
  return pruneDangling([...components.filter((c) => !excess.has(c.id)), ...wrappers])
}

/** 화면 어디에도 보이지 않는 주장 → "나머지 항목" 구획. 대체 비교·강조도 주장 본문과 인용을 보여 주므로 보인 것으로 친다 */
function appendRemainingClaims(
  components: Component[],
  data: SurfaceDataIndex,
  freshId: (base: string) => string,
): void {
  const shown = new Set(shownKeys(components))
  const missing = allKeys(data).filter((k) => !shown.has(k))
  if (missing.length === 0) return
  const list = freshId('remaining_claims')
  const section = freshId('remaining')
  components.push(
    { id: section, component: 'Section', title: SECTION_TITLES.remaining, child: list },
    { id: list, component: 'RemainingClaims', claims: missing },
  )
  findRoot(components)?.children?.push(section)
}

const hasContent = (components: readonly Component[]): boolean =>
  components.some((c) => CONTENT.has(c.component))

const hasContentBesidesRemaining = (components: readonly Component[]): boolean =>
  components.some((c) => CONTENT.has(c.component) && c.component !== 'RemainingClaims')

/**
 * AI 배치 검사(contracts/governance-catalog.md "검사 순서" 1~8). 어긴 것은 버리고 사유별로 센다.
 * 결과에는 모든 주장이 놓임 컴포넌트에 정확히 한 번 나온다(빠진 주장은 "나머지 항목"). 쓸 수 없으면 fallback.
 */
export function sanitizeLayout(raw: unknown, data: SurfaceDataIndex): SanitizeResult {
  const tally = new DropTally()
  const fail = (fallback: 'empty' | 'invalid'): SanitizeResult => ({
    components: [],
    dropped: tally.counts,
    fallback,
  })

  const list = entryList(raw)
  if (!list) return fail('invalid')
  if (list.length === 0) return fail('empty')
  if (list.length > ENTRY_CAP) tally.add('limit', list.length - ENTRY_CAP)

  const untitled = new Set<string>()
  const byId = checkEntries(list.slice(0, ENTRY_CAP), {
    data,
    techNames: technologyNames(data),
    tally,
    untitled,
  })
  keepOnlyButtonsInActionBars(byId, tally)
  countUndeclaredReferences(byId.values(), declaredIds(list), tally)

  let components = pruneDangling([...byId.values()])
  if (!findRoot(components)) return fail('invalid')
  components = enforceTree(components, tally)
  components = keepFirstClaimOccurrence(components, tally)
  if (!findRoot(components)) return fail('invalid')
  if (!hasContent(components)) return fail('empty')

  const freshId = idAllocator(components)
  components = ensureContainerRoot(components, freshId)
  fillDefaultTitles(components, untitled, data)
  components = wrapUntitledContent(components, data, freshId, tally)
  appendRemainingClaims(components, data, freshId)

  if (!hasContentBesidesRemaining(components)) return fail('empty')
  return { components: preorder(components), dropped: tally.counts, fallback: null }
}
