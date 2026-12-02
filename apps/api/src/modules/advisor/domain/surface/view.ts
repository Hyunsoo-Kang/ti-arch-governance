import { SECTIONS, type Section } from '../advice.js'
import { A2UI_VERSION, type ActionName, CATALOG_ID, CATALOG_VERSION } from './catalog.js'
import { type Component, pruneDangling } from './component.js'

export type FallbackReason = 'disabled' | 'empty' | 'invalid' | 'timeout' | 'provider_error' | 'legacy'

/** 화면 데이터 모델(data-model AdviceSurfaceData). 저장하지 않고 007 조회 결과로 만든다 */
export interface AdviceSurfaceData<C extends { key: string } = { key: string }> {
  summary: string
  scopeNote: string | null
  stats: { total: number; verified: number; removed: number; rate: number | null }
  claims: Record<string, C & { section: Section }>
  sections: Record<Section, string[]>
}

/** 권고(저장 모양 또는 007 화면 모양) → 화면 데이터 */
export function surfaceData<C extends { key: string }>(
  advice: { summary: string; scopeNote: string | null; sections: Record<Section, C[]> },
  stats: { total: number; verified: number; removed: number },
): AdviceSurfaceData<C> {
  const claims: Record<string, C & { section: Section }> = {}
  for (const section of SECTIONS) for (const c of advice.sections[section]) claims[c.key] = { ...c, section }
  return {
    summary: advice.summary,
    scopeNote: advice.scopeNote,
    stats: { ...stats, rate: stats.total > 0 ? stats.verified / stats.total : null },
    claims,
    sections: Object.fromEntries(SECTIONS.map((s) => [s, advice.sections[s].map((c) => c.key)])) as Record<
      Section,
      string[]
    >,
  }
}

/** 보는 사람이 할 수 없는 동작의 버튼을 뺀다(FR-013·FR-014). 비게 된 ActionBar·구획도 함께 */
export function forViewer(
  components: readonly Component[],
  can: (action: ActionName) => boolean,
): Component[] {
  return pruneDangling(
    components.filter((c) => c.component !== 'Button' || (c.action ? can(c.action.event.name) : false)),
  )
}

export interface AdviceSurface<C extends { key: string } = { key: string }> {
  catalogId: string
  catalogVersion: string
  fallback: boolean
  fallbackReason: FallbackReason | null
  create: { version: typeof A2UI_VERSION; createSurface: { surfaceId: string; catalogId: string } }
  components: {
    version: typeof A2UI_VERSION
    updateComponents: { surfaceId: string; components: Component[] }
  }
  data: {
    version: typeof A2UI_VERSION
    updateDataModel: { surfaceId: string; path: '/'; value: AdviceSurfaceData<C> }
  }
}

/** createSurface → updateComponents → updateDataModel 세 메시지 */
export function surfaceMessages<C extends { key: string }>(
  requestId: string,
  components: Component[],
  data: AdviceSurfaceData<C>,
  meta: { fallback: boolean; fallbackReason: FallbackReason | null },
): AdviceSurface<C> {
  const surfaceId = `advice-${requestId}`
  return {
    catalogId: CATALOG_ID,
    catalogVersion: CATALOG_VERSION,
    fallback: meta.fallback,
    fallbackReason: meta.fallbackReason,
    create: { version: A2UI_VERSION, createSurface: { surfaceId, catalogId: CATALOG_ID } },
    components: { version: A2UI_VERSION, updateComponents: { surfaceId, components } },
    data: { version: A2UI_VERSION, updateDataModel: { surfaceId, path: '/', value: data } },
  }
}
