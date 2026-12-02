import { SECTIONS } from '../advice.js'
import {
  ACTIONS,
  type ActionName,
  CLAIM_SECTIONS,
  COMPONENT_ID,
  COMPONENT_NAMES,
  type ComponentName,
  type DropReason,
  FIXED_PATH,
  LIMITS,
  PROPS,
  SECTION_TITLES,
  SYSTEM_ONLY,
} from './catalog.js'
import { childIds, type Component, pruneDangling, type SurfaceDataIndex } from './component.js'

export type Dropped = Partial<Record<DropReason, number>>

export interface SanitizeResult {
  components: Component[]
  dropped: Dropped
  fallback: null | 'empty' | 'invalid'
}

/** 주장을 "놓는" 컴포넌트. 모든 주장은 이 가운데 정확히 한 곳에 나온다 */
export const PLACEMENT: ReadonlySet<ComponentName> = new Set([
  'ClaimList',
  'TechVerdictTable',
  'DecisionList',
  'SimilarList',
  'RiskTable',
  'RemainingClaims',
])

/** 내용 블록(제목 있는 구획 안에 있어야 함) */
const CONTENT: ReadonlySet<ComponentName> = new Set([
  ...PLACEMENT,
  'Summary',
  'ScopeNote',
  'VerifiedDial',
  'AlternativesCompare',
  'Highlight',
])

const CONTAINERS: ReadonlySet<ComponentName> = new Set(['Column', 'Row'])

/** 시스템이 화면 구성을 위해 아껴 두는 칸(root 감싸기 1 + 나머지 항목 2) */
const RESERVED = 3

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): v is T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v)

const isComponentName = (v: unknown): v is ComponentName => oneOf(v, COMPONENT_NAMES)

const CITATION = /[A-Z]{3}-\S*@v\d/
const URL_LIKE = /(https?:|www\.|:\/\/|\b[a-z0-9-]+\.(com|net|org|io|kr|dev|app)\b)/i

/** AI가 쓴 글(Label) 검사(FR-004). 통과하면 다듬은 글, 아니면 null */
export function checkLabel(value: unknown, techNames: readonly string[]): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  // 글자 수는 코드 포인트로 센다(한글·기호를 한 글자로)
  const length = Array.from(text).length
  if (length < 1 || length > LIMITS.labelChars) return null
  if (/[\r\n]/.test(text) || /\p{Nd}/u.test(text)) return null
  if (CITATION.test(text) || /[⟦⟧]/.test(text) || URL_LIKE.test(text)) return null
  const lower = text.toLowerCase()
  if (techNames.some((n) => n.length >= 2 && lower.includes(n.toLowerCase()))) return null
  return text
}

/** 이 권고 technologies의 기술 이름(Label에 쓰지 못함) */
export const technologyNames = (data: SurfaceDataIndex): string[] => [
  ...new Set(
    Object.values(data.claims).flatMap((c) =>
      c.section === 'technologies' && c.technology ? [c.technology.name.trim()] : [],
    ),
  ),
]

/** AlternativesCompare에 올 수 있는 주장: 피해야 함 또는 기준선 금지·퇴출 */
const isAlternative = (data: SurfaceDataIndex, key: string): boolean => {
  const c = data.claims[key]
  if (!c || c.section !== 'technologies') return false
  const status = c.baselineVerdict?.status
  return c.stance === 'avoid' || status === 'forbidden' || status === 'sunset' || status === 'sunset_overdue'
}

/** 주장 key가 이 컴포넌트에 올 수 있는지 */
export function claimFits(data: SurfaceDataIndex, name: ComponentName, key: string): boolean {
  const claim = data.claims[key]
  if (!claim) return false
  if (name === 'AlternativesCompare') return isAlternative(data, key)
  const allowed = CLAIM_SECTIONS[name]
  return allowed === null || (allowed?.includes(claim.section) ?? false)
}

/** 모든 주장 key(구역 순서) */
export const allKeys = (data: SurfaceDataIndex): string[] => SECTIONS.flatMap((s) => data.sections[s])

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

/** 주장 목록이 놓인 구역에 맞는 기본 제목 */
function defaultTitle(byId: ReadonlyMap<string, Component>, id: string, data: SurfaceDataIndex): string {
  const stack = [id]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const cur = byId.get(stack.shift() ?? '')
    if (!cur || seen.has(cur.id)) continue
    seen.add(cur.id)
    const key = cur.claims?.[0] ?? cur.claim
    const section = key ? data.claims[key]?.section : undefined
    if (section) return SECTION_TITLES[section]
    if (cur.component === 'Summary' || cur.component === 'VerifiedDial') return SECTION_TITLES.summary
    stack.push(...childIds(cur))
  }
  return SECTION_TITLES.summary
}

/**
 * AI 배치 검사(contracts/governance-catalog.md "검사 순서" 1~8). 어긴 것은 버리고 사유별로 센다.
 * 결과에는 모든 주장이 놓임 컴포넌트에 정확히 한 번 나온다(빠진 주장은 "나머지 항목"). 쓸 수 없으면 fallback.
 */
export function sanitizeLayout(raw: unknown, data: SurfaceDataIndex): SanitizeResult {
  const dropped: Dropped = {}
  const drop = (reason: DropReason, n = 1) => {
    if (n > 0) dropped[reason] = (dropped[reason] ?? 0) + n
  }
  const fail = (fallback: 'empty' | 'invalid'): SanitizeResult => ({ components: [], dropped, fallback })

  // 1. 형식
  const list = Array.isArray(raw)
    ? (raw as unknown[])
    : isRecord(raw) && Array.isArray(raw['components'])
      ? (raw['components'] as unknown[])
      : null
  if (!list) return fail('invalid')
  if (list.length === 0) return fail('empty')

  const techNames = technologyNames(data)
  const cap = LIMITS.components - RESERVED
  if (list.length > cap) drop('limit', list.length - cap)
  // 입력에 나온 id 전부(버려진 것 포함). 없는 id를 가리킨 것과 버린 것을 가리킨 것을 나눠 센다
  const known = new Set<string>()
  for (const entry of list) if (isRecord(entry) && typeof entry['id'] === 'string') known.add(entry['id'])
  const untitled = new Set<string>()
  const byId = new Map<string, Component>()
  const ids = new Set<string>()

  function checkComponent(entry: Record<string, unknown>, id: string, name: ComponentName): Component | null {
    const c: Component = { id, component: name }
    const props = PROPS[name]
    let claimsGiven = false
    let labelBad = false
    let actionBad: DropReason | null = null
    for (const [prop, value] of Object.entries(entry)) {
      if (prop === 'id' || prop === 'component') continue
      if (!props.includes(prop)) {
        drop('unknown_property')
        continue
      }
      switch (prop) {
        case 'children': {
          const refs = Array.isArray(value) ? value : []
          if (!Array.isArray(value)) drop('bad_reference')
          c.children = refs.filter((r): r is string => typeof r === 'string' && COMPONENT_ID.test(r))
          drop('bad_reference', refs.length - c.children.length)
          break
        }
        case 'child':
          if (typeof value === 'string' && COMPONENT_ID.test(value)) c.child = value
          else drop('bad_reference')
          break
        case 'tabs': {
          const tabs = Array.isArray(value) ? value : []
          c.tabs = []
          for (const tab of tabs) {
            if (!isRecord(tab) || typeof tab['child'] !== 'string' || !COMPONENT_ID.test(tab['child'])) {
              drop('bad_reference')
              continue
            }
            if (c.tabs.length >= LIMITS.tabs.max) {
              drop('limit')
              continue
            }
            const title = checkLabel(tab['title'], techNames)
            if (title === null) {
              if (tab['title'] !== undefined) drop('bad_label')
              untitled.add(`${id}#${c.tabs.length}`)
            }
            c.tabs.push({ title: title ?? '', child: tab['child'] })
          }
          break
        }
        case 'title': {
          const title = checkLabel(value, techNames)
          if (title === null) drop('bad_label')
          else c.title = title
          break
        }
        case 'gap':
          if (oneOf(value, ['sm', 'md', 'lg'] as const)) c.gap = value
          else drop('unknown_property')
          break
        case 'wrap':
        case 'showQuestions':
          if (typeof value === 'boolean') c[prop] = value
          else drop('unknown_property')
          break
        case 'emphasis':
          if (oneOf(value, ['primary', 'default', 'subtle'] as const)) c.emphasis = value
          else drop('unknown_property')
          break
        case 'tone': {
          const allowed =
            name === 'Highlight'
              ? (['info', 'warning', 'danger'] as const)
              : (['neutral', 'info', 'warning', 'danger'] as const)
          if (oneOf(value, allowed)) c.tone = value
          else drop('unknown_property')
          break
        }
        case 'variant': {
          const allowed = name === 'Button' ? ['primary', 'default'] : ['list', 'cards', 'compact']
          if (oneOf(value, allowed)) c.variant = value
          else drop('unknown_property')
          break
        }
        case 'text':
        case 'stats': {
          const fixed = FIXED_PATH[name]
          if (fixed) {
            // 경로가 아닌 글(자유 글 주장)이나 다른 경로는 버리고 정해진 경로로
            if (!isRecord(value) || value['@path'] !== fixed.path) drop('bad_claim')
          } else if (name === 'Highlight') {
            const text = checkLabel(value, techNames)
            if (text === null) labelBad = true
            else c.text = text
          }
          break
        }
        case 'claims': {
          claimsGiven = true
          const keys: unknown[] = Array.isArray(value) ? value : []
          if (!Array.isArray(value)) drop('bad_claim')
          const good = keys.filter((k): k is string => typeof k === 'string' && claimFits(data, name, k))
          drop('bad_claim', keys.length - good.length)
          c.claims = [...new Set(good)]
          drop('duplicate_claim', good.length - c.claims.length)
          break
        }
        case 'claim':
          if (typeof value === 'string' && data.claims[value]) c.claim = value
          break
        case 'label': {
          const label = checkLabel(value, techNames)
          if (label === null) labelBad = true
          else c.label = label
          break
        }
        case 'action': {
          const checked = checkAction(value)
          if (typeof checked === 'string') actionBad = checked
          else c.action = checked
          break
        }
      }
    }
    const fixed = FIXED_PATH[name]
    if (fixed) {
      if (name === 'ScopeNote' && !data.scopeNote) return null
      if (fixed.prop === 'stats') c.stats = { '@path': fixed.path }
      else c.text = { '@path': fixed.path }
    }
    if (name in CLAIM_SECTIONS && name !== 'RemainingClaims' && (c.claims?.length ?? 0) === 0) {
      if (!claimsGiven) drop('bad_claim')
      return null
    }
    let reason: DropReason | null = null
    if (name === 'Highlight')
      reason = labelBad || c.text === undefined ? 'bad_label' : !c.claim ? 'bad_claim' : null
    if (name === 'Button')
      reason = actionBad ?? (!c.action ? 'bad_action' : labelBad || !c.label ? 'bad_label' : null)
    if (name === 'Section' && c.child === undefined) {
      if (entry['child'] === undefined) drop('bad_reference')
      return null
    }
    if (reason) {
      drop(reason)
      return null
    }
    if (name === 'Section' && c.title === undefined) untitled.add(id)
    return c
  }

  function checkAction(value: unknown): Component['action'] | DropReason {
    if (!isRecord(value) || !isRecord(value['event'])) return 'bad_action'
    const event = value['event']
    if (typeof event['name'] !== 'string') return 'bad_action'
    if (!oneOf<ActionName>(event['name'], ACTIONS)) return 'forbidden_action'
    const context = event['context']
    if (context === undefined) return { event: { name: event['name'] } }
    if (!isRecord(context)) return 'bad_action'
    const claims = context['claims']
    if (claims === undefined) return { event: { name: event['name'], context: {} } }
    if (!Array.isArray(claims) || !claims.every((k) => typeof k === 'string' && data.claims[k]))
      return 'bad_action'
    return { event: { name: event['name'], context: { claims: [...new Set(claims as string[])] } } }
  }

  // 2~5. id·컴포넌트·속성·경로·주장·Label·동작
  for (const entry of list.slice(0, cap)) {
    if (!isRecord(entry) || typeof entry['id'] !== 'string' || !COMPONENT_ID.test(entry['id'])) {
      drop('bad_reference')
      continue
    }
    const id = entry['id']
    if (ids.has(id)) {
      drop('bad_reference')
      continue
    }
    ids.add(id)
    const name = entry['component']
    if (!isComponentName(name) || SYSTEM_ONLY.has(name)) {
      drop('unknown_component')
      continue
    }
    const checked = checkComponent(entry, id, name)
    if (checked) byId.set(id, checked)
  }

  // ActionBar에는 Button만
  for (const c of byId.values())
    if (c.component === 'ActionBar' && c.children) {
      const kept = c.children.filter((id) => !byId.has(id) || byId.get(id)?.component === 'Button')
      drop('bad_reference', c.children.length - kept.length)
      c.children = kept
    }
  // 입력에 아예 없던 id를 가리킨 참조
  for (const c of byId.values()) drop('bad_reference', childIds(c).filter((id) => !known.has(id)).length)

  let components = pruneDangling([...byId.values()])
  if (!components.some((c) => c.id === 'root')) return fail('invalid')

  // 2. 나무 모양: 순환·여러 부모·깊이
  {
    const map = new Map(components.map((c) => [c.id, c]))
    const visited = new Set<string>()
    const cut = new Set<string>()
    const walk = (c: Component, depth: number, ancestors: Set<string>) => {
      visited.add(c.id)
      const keep = (child: string): boolean => {
        if (ancestors.has(child) || child === c.id || visited.has(child)) {
          drop('bad_reference')
          return false
        }
        if (depth + 1 > LIMITS.depth) {
          cut.add(child)
          return false
        }
        return true
      }
      const go = (child: string) => {
        const next = map.get(child)
        if (next) walk(next, depth + 1, new Set([...ancestors, c.id]))
      }
      if (c.children) {
        c.children = c.children.filter((child) => {
          const ok = keep(child)
          if (ok) go(child)
          return ok
        })
      } else if (c.child !== undefined) {
        if (keep(c.child)) go(c.child)
        else delete c.child
      } else if (c.tabs) {
        c.tabs = c.tabs.filter((tab) => {
          const ok = keep(tab.child)
          if (ok) go(tab.child)
          return ok
        })
      }
    }
    const root = map.get('root')
    if (root) walk(root, 1, new Set())
    // 깊이로 잘린 가지는 limit, 그 밖에 닿지 않는 것은 bad_reference
    const deep = new Set<string>()
    const mark = [...cut]
    while (mark.length > 0) {
      const id = mark.pop() ?? ''
      if (deep.has(id) || visited.has(id)) continue
      deep.add(id)
      const c = map.get(id)
      if (c) mark.push(...childIds(c))
    }
    for (const c of components) if (!visited.has(c.id)) drop(deep.has(c.id) ? 'limit' : 'bad_reference')
    components = pruneDangling(components.filter((c) => visited.has(c.id)))
  }

  // 6. 같은 주장은 처음 나온 곳에만(놓임·대체 비교·강조를 따로 센다)
  {
    const placed = new Set<string>()
    const compared = new Set<string>()
    const highlighted = new Set<string>()
    const removed = new Set<string>()
    for (const c of preorder(components)) {
      if (c.claims) {
        const seen = PLACEMENT.has(c.component) ? placed : compared
        const kept = c.claims.filter((k) => !seen.has(k))
        drop('duplicate_claim', c.claims.length - kept.length)
        kept.forEach((k) => seen.add(k))
        c.claims = kept
        if (kept.length === 0) removed.add(c.id)
      }
      if (c.component === 'Highlight' && c.claim) {
        if (highlighted.has(c.claim)) {
          drop('duplicate_claim')
          removed.add(c.id)
        }
        highlighted.add(c.claim)
      }
    }
    components = pruneDangling(components.filter((c) => !removed.has(c.id)))
  }

  const rootOf = () => components.find((c) => c.id === 'root')
  if (!rootOf()) return fail('invalid')
  if (!components.some((c) => CONTENT.has(c.component))) return fail('empty')

  const taken = new Set(components.map((c) => c.id))
  const freshId = (base: string): string => {
    let n = 0
    let id = base
    while (taken.has(id)) id = `${base}_${++n}`
    taken.add(id)
    return id
  }

  // root가 묶음이 아니면 Column으로 감싼다(나머지 항목을 root 아래에 붙이려고)
  const root = rootOf()
  if (root && !CONTAINERS.has(root.component)) {
    const moved = freshId('root_body')
    root.id = moved
    components.unshift({ id: 'root', component: 'Column', children: [moved] })
  }

  // 제목 없는 구획·탭은 기본 제목
  {
    const map = new Map(components.map((c) => [c.id, c]))
    for (const c of components) {
      if (c.component === 'Section' && (untitled.has(c.id) || !c.title) && c.child)
        c.title = defaultTitle(map, c.child, data)
      c.tabs?.forEach((tab, i) => {
        if (untitled.has(`${c.id}#${i}`) || !tab.title) tab.title = defaultTitle(map, tab.child, data)
      })
    }
  }

  // 제목 있는 구획 밖의 내용 블록은 기본 제목 구획으로 감싼다(읽기 순서·제목, FR-015)
  {
    const map = new Map(components.map((c) => [c.id, c]))
    const wrap = new Map<string, string>()
    const excess = new Set<string>()
    let budget = LIMITS.components - components.length - 2
    const walk = (c: Component, titled: boolean) => {
      const inside = titled || c.component === 'Section' || c.component === 'Tabs'
      for (const id of childIds(c)) {
        const child = map.get(id)
        if (!child) continue
        if (!inside && CONTENT.has(child.component)) {
          if (budget > 0) {
            budget--
            wrap.set(id, freshId(`${id.slice(0, 30)}_sec`))
          } else excess.add(id)
          continue
        }
        walk(child, inside)
      }
    }
    const top = map.get('root')
    if (top) walk(top, false)
    drop('limit', excess.size)
    const swap = (id: string) => wrap.get(id) ?? id
    const added: Component[] = []
    for (const c of components) {
      if (c.children) c.children = c.children.map(swap)
      if (c.child !== undefined) c.child = swap(c.child)
    }
    for (const [id, section] of wrap)
      added.push({ id: section, component: 'Section', title: defaultTitle(map, id, data), child: id })
    components = pruneDangling([...components.filter((c) => !excess.has(c.id)), ...added])
  }

  // 7. 화면 어디에도 보이지 않는 주장 → "나머지 항목" 구획. 대체 비교·강조도 주장 본문과 인용을 보여 주므로 보인 것으로 친다
  const placed = new Set(shownKeys(components))
  const missing = allKeys(data).filter((k) => !placed.has(k))
  if (missing.length > 0) {
    const list = freshId('remaining_claims')
    const section = freshId('remaining')
    components.push(
      { id: section, component: 'Section', title: SECTION_TITLES.remaining, child: list },
      { id: list, component: 'RemainingClaims', claims: missing },
    )
    rootOf()?.children?.push(section)
  }

  // 8. 내용이 없으면 기본 배치
  if (!components.some((c) => CONTENT.has(c.component) && c.component !== 'RemainingClaims'))
    return fail('empty')
  return { components: preorder(components), dropped, fallback: null }
}

/** 화면에 보이는 주장 key(놓임 목록 + 대체 비교 + 강조) */
export const shownKeys = (components: readonly Component[]): string[] =>
  components.flatMap((c) =>
    PLACEMENT.has(c.component) || c.component === 'AlternativesCompare'
      ? (c.claims ?? [])
      : c.component === 'Highlight' && c.claim
        ? [c.claim]
        : [],
  )

/** 화면에 놓인 주장 key(놓임 컴포넌트 기준, 나온 횟수만큼) */
export const placedKeys = (components: readonly Component[]): string[] =>
  components.flatMap((c) => (PLACEMENT.has(c.component) ? (c.claims ?? []) : []))
