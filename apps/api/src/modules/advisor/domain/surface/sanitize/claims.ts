import { SECTIONS } from '../../advice.js'
import { COMPONENTS, type ComponentName, PLACEMENT } from '../catalog.js'
import type { Component, SurfaceDataIndex } from '../component.js'

const RETIRED_STATUSES: ReadonlySet<string> = new Set(['forbidden', 'sunset', 'sunset_overdue'])

const isAlternative = (data: SurfaceDataIndex, key: string): boolean => {
  const c = data.claims[key]
  if (!c || c.section !== 'technologies') return false
  const status = c.baselineVerdict?.status
  return c.stance === 'avoid' || (status !== undefined && RETIRED_STATUSES.has(status))
}

/** 주장 key가 이 컴포넌트에 올 수 있는지 */
export function claimFits(data: SurfaceDataIndex, name: ComponentName, key: string): boolean {
  const claim = data.claims[key]
  if (!claim) return false
  if (name === 'AlternativesCompare') return isAlternative(data, key)
  const allowed = COMPONENTS[name].claimSections
  return allowed === 'any' || (allowed?.includes(claim.section) ?? false)
}

export const allKeys = (data: SurfaceDataIndex): string[] => SECTIONS.flatMap((s) => data.sections[s])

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
