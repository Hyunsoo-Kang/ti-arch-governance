import {
  ACTIONS,
  type ActionName,
  COMPONENT_ID,
  COMPONENTS,
  type ComponentName,
  type ComponentSpec,
  type DropReason,
  LIMITS,
} from '../catalog.js'
import type { Component, ComponentProp, SurfaceDataIndex } from '../component.js'
import { claimFits } from './claims.js'
import type { DropTally } from './drop-tally.js'
import { isRecord, oneOf } from './guards.js'
import { checkLabel } from './label.js'
import { tabKey } from './titles.js'

export interface CheckContext {
  data: SurfaceDataIndex
  techNames: readonly string[]
  tally: DropTally
  /** 제목이 버려졌거나 없는 구획 id·탭 키(나중에 기본 제목을 붙인다) */
  untitled: Set<string>
}

interface Draft {
  readonly c: Component
  readonly name: ComponentName
  readonly spec: ComponentSpec
  claimsGiven: boolean
  labelBad: boolean
  actionBad: DropReason | null
}

type PropCheck = (value: unknown, draft: Draft, ctx: CheckContext) => void

const isComponentId = (v: unknown): v is string => typeof v === 'string' && COMPONENT_ID.test(v)

const checkFixedPath = (value: unknown, draft: Draft, ctx: CheckContext): boolean => {
  const fixed = draft.spec.fixedPath
  if (!fixed) return false
  if (!isRecord(value) || value['@path'] !== fixed.path) ctx.tally.add('bad_claim')
  return true
}

function checkAction(value: unknown, data: SurfaceDataIndex): Component['action'] | DropReason {
  if (!isRecord(value) || !isRecord(value['event'])) return 'bad_action'
  const event = value['event']
  const name = event['name']
  if (typeof name !== 'string') return 'bad_action'
  if (!oneOf<ActionName>(name, ACTIONS)) return 'forbidden_action'
  const context = event['context']
  if (context === undefined) return { event: { name } }
  if (!isRecord(context)) return 'bad_action'
  const claims: unknown = context['claims']
  if (claims === undefined) return { event: { name, context: {} } }
  if (!Array.isArray(claims)) return 'bad_action'
  const keys = claims.filter((k): k is string => typeof k === 'string' && data.claims[k] !== undefined)
  if (keys.length !== claims.length) return 'bad_action'
  return { event: { name, context: { claims: [...new Set(keys)] } } }
}

const PROP_CHECKS: Readonly<Record<ComponentProp, PropCheck>> = {
  children: (value, { c }, { tally }) => {
    const refs: unknown[] = Array.isArray(value) ? value : []
    if (!Array.isArray(value)) tally.add('bad_reference')
    c.children = refs.filter(isComponentId)
    tally.add('bad_reference', refs.length - c.children.length)
  },
  child: (value, { c }, { tally }) => {
    if (isComponentId(value)) c.child = value
    else tally.add('bad_reference')
  },
  tabs: (value, { c }, { tally, techNames, untitled }) => {
    const tabs: unknown[] = Array.isArray(value) ? value : []
    const kept: NonNullable<Component['tabs']> = []
    c.tabs = kept
    for (const tab of tabs) {
      if (!isRecord(tab) || !isComponentId(tab['child'])) {
        tally.add('bad_reference')
        continue
      }
      if (kept.length >= LIMITS.tabs.max) {
        tally.add('limit')
        continue
      }
      const title = checkLabel(tab['title'], techNames)
      if (title === null) {
        if (tab['title'] !== undefined) tally.add('bad_label')
        untitled.add(tabKey(c.id, kept.length))
      }
      kept.push({ title: title ?? '', child: tab['child'] })
    }
  },
  title: (value, { c }, { tally, techNames }) => {
    const title = checkLabel(value, techNames)
    if (title === null) tally.add('bad_label')
    else c.title = title
  },
  gap: (value, { c }, { tally }) => {
    if (oneOf(value, ['sm', 'md', 'lg'] as const)) c.gap = value
    else tally.add('unknown_property')
  },
  wrap: (value, { c }, { tally }) => {
    if (typeof value === 'boolean') c.wrap = value
    else tally.add('unknown_property')
  },
  showQuestions: (value, { c }, { tally }) => {
    if (typeof value === 'boolean') c.showQuestions = value
    else tally.add('unknown_property')
  },
  emphasis: (value, { c }, { tally }) => {
    if (oneOf(value, ['primary', 'default', 'subtle'] as const)) c.emphasis = value
    else tally.add('unknown_property')
  },
  tone: (value, { c, spec }, { tally }) => {
    if (oneOf(value, spec.tones ?? [])) c.tone = value
    else tally.add('unknown_property')
  },
  variant: (value, { c, spec }, { tally }) => {
    if (oneOf(value, spec.variants ?? [])) c.variant = value
    else tally.add('unknown_property')
  },
  text: (value, draft, ctx) => {
    if (checkFixedPath(value, draft, ctx)) return
    const text = checkLabel(value, ctx.techNames)
    if (text === null) draft.labelBad = true
    else draft.c.text = text
  },
  stats: (value, draft, ctx) => {
    checkFixedPath(value, draft, ctx)
  },
  claims: (value, draft, { data, tally }) => {
    draft.claimsGiven = true
    const keys: unknown[] = Array.isArray(value) ? value : []
    if (!Array.isArray(value)) tally.add('bad_claim')
    const good = keys.filter((k): k is string => typeof k === 'string' && claimFits(data, draft.name, k))
    tally.add('bad_claim', keys.length - good.length)
    draft.c.claims = [...new Set(good)]
    tally.add('duplicate_claim', good.length - draft.c.claims.length)
  },
  claim: (value, { c }, { data }) => {
    if (typeof value === 'string' && data.claims[value]) c.claim = value
  },
  label: (value, draft, { techNames }) => {
    const label = checkLabel(value, techNames)
    if (label === null) draft.labelBad = true
    else draft.c.label = label
  },
  action: (value, draft, { data }) => {
    const checked = checkAction(value, data)
    if (typeof checked === 'string') draft.actionBad = checked
    else draft.c.action = checked
  },
}

const allowsProp = (spec: ComponentSpec, prop: string): prop is ComponentProp =>
  (spec.props as readonly string[]).includes(prop)

function applyFixedPath(draft: Draft): void {
  const fixed = draft.spec.fixedPath
  if (!fixed) return
  if (fixed.prop === 'stats') draft.c.stats = { '@path': fixed.path }
  else draft.c.text = { '@path': fixed.path }
}

function missingRequiredReason(draft: Draft): DropReason | null {
  const { c, name, labelBad, actionBad } = draft
  if (name === 'Highlight')
    return labelBad || c.text === undefined ? 'bad_label' : !c.claim ? 'bad_claim' : null
  if (name === 'Button')
    return actionBad ?? (!c.action ? 'bad_action' : labelBad || !c.label ? 'bad_label' : null)
  return null
}

const isClaimListWithoutClaims = (draft: Draft): boolean =>
  draft.spec.claimSections !== undefined &&
  draft.name !== 'RemainingClaims' &&
  (draft.c.claims?.length ?? 0) === 0

/** 입력 한 칸을 카탈로그 속성 규칙으로 거른다. 쓸 수 없으면 null(버린 사유는 tally에) */
export function checkComponent(
  entry: Readonly<Record<string, unknown>>,
  id: string,
  name: ComponentName,
  ctx: CheckContext,
): Component | null {
  const draft: Draft = {
    c: { id, component: name },
    name,
    spec: COMPONENTS[name],
    claimsGiven: false,
    labelBad: false,
    actionBad: null,
  }
  for (const [prop, value] of Object.entries(entry)) {
    if (prop === 'id' || prop === 'component') continue
    if (allowsProp(draft.spec, prop)) PROP_CHECKS[prop](value, draft, ctx)
    else ctx.tally.add('unknown_property')
  }
  if (draft.spec.fixedPath) {
    if (name === 'ScopeNote' && !ctx.data.scopeNote) return null
    applyFixedPath(draft)
  }
  if (isClaimListWithoutClaims(draft)) {
    if (!draft.claimsGiven) ctx.tally.add('bad_claim')
    return null
  }
  const reason = missingRequiredReason(draft)
  if (name === 'Section' && draft.c.child === undefined) {
    if (entry['child'] === undefined) ctx.tally.add('bad_reference')
    return null
  }
  if (reason) {
    ctx.tally.add(reason)
    return null
  }
  if (name === 'Section' && draft.c.title === undefined) ctx.untitled.add(id)
  return draft.c
}
