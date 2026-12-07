import { describe, expect, it } from 'vitest'
import type { StoredClaim } from '../advice.js'
import { CATALOG_ID, CATALOG_VERSION } from './catalog.js'
import type { Component } from './component.js'
import { forViewer, surfaceData, surfaceMessages } from './view.js'

const claim = (key: string): StoredClaim => ({
  key,
  statement: `${key} 주장`,
  rationale: '',
  confidence: 'high',
  conflict: false,
  citations: [],
  sourceRefs: [],
  grounded: false,
})

const advice = {
  summary: '요약',
  scopeNote: null,
  sections: {
    principles: [claim('P-1')],
    technologies: [claim('T-1'), claim('T-2')],
    decisions: [],
    similar: [],
    risks: [claim('R-1')],
    current: [],
    directions: [],
    questions: [],
    assumptions: [],
    gaps: [],
  },
}

const layout: Component[] = [
  { id: 'root', component: 'Column', children: ['s', 'bar'] },
  { id: 's', component: 'Section', title: '판정', child: 'list' },
  { id: 'list', component: 'ClaimList', claims: ['P-1'] },
  { id: 'bar', component: 'ActionBar', children: ['adr', 'fb'] },
  {
    id: 'adr',
    component: 'Button',
    label: '초안',
    action: { event: { name: 'open_adr_draft', context: { claims: ['T-1'] } } },
  },
  { id: 'fb', component: 'Button', label: '평가', action: { event: { name: 'feedback' } } },
]

describe('화면 데이터·보는 사람 거르기·메시지', () => {
  it('surfaceData: key → 주장+구역, 구역별 key 순서, 확인률', () => {
    const data = surfaceData(advice, { total: 4, verified: 3, removed: 1 })
    expect(data.claims['T-2']).toMatchObject({ key: 'T-2', section: 'technologies', statement: 'T-2 주장' })
    expect(data.sections).toEqual({
      principles: ['P-1'],
      technologies: ['T-1', 'T-2'],
      decisions: [],
      similar: [],
      risks: ['R-1'],
      current: [],
      directions: [],
      questions: [],
      assumptions: [],
      gaps: [],
    })
    expect(data.stats).toEqual({ total: 4, verified: 3, removed: 1, rate: 0.75 })
    expect(surfaceData(advice, { total: 0, verified: 0, removed: 0 }).stats.rate).toBeNull()
  })

  it('forViewer: 할 수 없는 동작의 버튼을 빼고, 비게 된 ActionBar·참조도 없앤다', () => {
    const some = forViewer(layout, (a) => a === 'feedback')
    expect(some.find((c) => c.id === 'bar')?.children).toEqual(['fb'])
    expect(some.some((c) => c.id === 'adr')).toBe(false)
    const none = forViewer(layout, () => false)
    expect(none.some((c) => c.component === 'ActionBar' || c.component === 'Button')).toBe(false)
    expect(none.find((c) => c.id === 'root')?.children).toEqual(['s'])
    expect(forViewer(layout, () => true)).toEqual(layout)
  })

  it('surfaceMessages: createSurface → updateComponents → updateDataModel', () => {
    const data = surfaceData(advice, { total: 0, verified: 0, removed: 0 })
    const surface = surfaceMessages('r1', layout, data, { fallback: true, fallbackReason: 'legacy' })
    expect(surface).toMatchObject({
      catalogId: CATALOG_ID,
      catalogVersion: CATALOG_VERSION,
      fallback: true,
      fallbackReason: 'legacy',
      create: { version: '1.0', createSurface: { surfaceId: 'advice-r1', catalogId: CATALOG_ID } },
      components: { version: '1.0', updateComponents: { surfaceId: 'advice-r1', components: layout } },
      data: { version: '1.0', updateDataModel: { surfaceId: 'advice-r1', path: '/', value: data } },
    })
  })
})
