import { describe, expect, it } from 'vitest'
import {
  type AdviceSurface,
  buildSurface,
  buildTree,
  CATALOG_ID,
  childrenOf,
  claimKeysIn,
  claimsOf,
  contains,
  renderOrder,
  resolve,
  resolvePointer,
  type SurfaceClaim,
  type SurfaceComponent,
  type SurfaceData,
} from './a2ui'

const claim = (key: string, section: SurfaceClaim['section']): SurfaceClaim => ({
  key,
  section,
  statement: `${key} 주장`,
  rationale: '이유',
  confidence: 'high',
  conflict: false,
  citations: [],
  removedCount: 0,
  changedSince: false,
  sourceRefs: [],
  grounded: true,
  support: null,
})

const data: SurfaceData = {
  summary: '요약 글',
  scopeNote: null,
  stats: { total: 4, verified: 3, removed: 1, rate: 0.75 },
  claims: { 'T-1': claim('T-1', 'technologies'), 'R-1': claim('R-1', 'risks') },
  sections: {
    principles: [],
    technologies: ['T-1'],
    decisions: [],
    similar: [],
    risks: ['R-1'],
    current: [],
    directions: [],
    questions: [],
    assumptions: [],
    gaps: [],
  },
}

const map = (list: SurfaceComponent[]) => new Map(list.map((c) => [c.id, c]))

function surface(components: SurfaceComponent[], overrides: Partial<AdviceSurface> = {}): AdviceSurface {
  return {
    catalogId: CATALOG_ID,
    catalogVersion: '1.0.0',
    fallback: false,
    fallbackReason: null,
    create: { version: '1.0', createSurface: { surfaceId: 'advice-1', catalogId: CATALOG_ID } },
    components: { version: '1.0', updateComponents: { surfaceId: 'advice-1', components } },
    data: { version: '1.0', updateDataModel: { surfaceId: 'advice-1', path: '/', value: data } },
    ...overrides,
  }
}

describe('resolvePointer', () => {
  const doc = { a: { 'b/c': 1, 'd~e': 2, list: ['x', 'y'] }, '': 'empty' }

  it('경로를 따라 값을 찾는다', () => {
    expect(resolvePointer(data, '/summary')).toBe('요약 글')
    expect(resolvePointer(data, '/stats/verified')).toBe(3)
    expect(resolvePointer(data, '/claims/T-1/key')).toBe('T-1')
    expect(resolvePointer(doc, '/a/list/1')).toBe('y')
  })

  it('~1은 /, ~0은 ~로 푼다', () => {
    expect(resolvePointer(doc, '/a/b~1c')).toBe(1)
    expect(resolvePointer(doc, '/a/d~0e')).toBe(2)
  })

  it('없는 경로·잘못된 형식·프로토타입은 undefined', () => {
    expect(resolvePointer(data, '/nope')).toBeUndefined()
    expect(resolvePointer(data, '/claims/X-9/key')).toBeUndefined()
    expect(resolvePointer(data, 'summary')).toBeUndefined()
    expect(resolvePointer(doc, '/a/list/01')).toBeUndefined()
    expect(resolvePointer(data, '/__proto__')).toBeUndefined()
    expect(resolvePointer(data, '/summary/length')).toBeUndefined()
  })

  it('빈 경로는 문서 전체', () => {
    expect(resolvePointer(data, '/')).toBe(data)
  })
})

describe('resolve', () => {
  it('글자는 그대로, 경로는 데이터에서', () => {
    expect(resolve(data, '기술 판정')).toBe('기술 판정')
    expect(resolve(data, { '@path': '/summary' })).toBe('요약 글')
    expect(resolve(data, { '@path': '/scopeNote' })).toBeNull()
    expect(resolve(data, undefined)).toBeUndefined()
  })
})

describe('claimsOf', () => {
  it('데이터 모델에 없는 key는 빠진다', () => {
    expect(claimsOf(data, ['R-1', 'X-1', 'T-1']).map((c) => c.key)).toEqual(['R-1', 'T-1'])
    expect(claimsOf(data, ['toString'])).toEqual([])
    expect(claimsOf(data, undefined)).toEqual([])
  })
})

describe('childrenOf', () => {
  it('children·child·tabs를 읽는다', () => {
    expect(childrenOf({ id: 'a', component: 'Column', children: ['x', 'y'] })).toEqual(['x', 'y'])
    expect(childrenOf({ id: 'a', component: 'Section', title: '제목', child: 'x' })).toEqual(['x'])
    expect(
      childrenOf({
        id: 'a',
        component: 'Tabs',
        tabs: [
          { title: '하나', child: 'x' },
          { title: '둘', child: 'y' },
        ],
      }),
    ).toEqual(['x', 'y'])
    expect(childrenOf({ id: 'a', component: 'Divider' })).toEqual([])
  })
})

describe('buildTree', () => {
  it('root부터 나열 순서대로 그린다', () => {
    const tree = buildTree(
      map([
        { id: 'root', component: 'Column', children: ['s1', 's2'] },
        { id: 's1', component: 'Section', title: '기술 판정', child: 'tech' },
        { id: 'tech', component: 'TechVerdictTable', claims: ['T-1'] },
        { id: 's2', component: 'Section', title: '리스크', child: 'risk' },
        { id: 'risk', component: 'RiskTable', claims: ['R-1'] },
      ]),
    )
    expect(renderOrder(tree)).toEqual(['root', 's1', 'tech', 's2', 'risk'])
    expect(tree?.children[0]?.children[0]?.depth).toBe(2)
    expect(tree && claimKeysIn(tree)).toEqual(['T-1', 'R-1'])
    expect(contains(tree, 'RiskTable')).toBe(true)
    expect(contains(tree, 'VerifiedDial')).toBe(false)
  })

  it('없는 id는 건너뛴다', () => {
    const tree = buildTree(
      map([
        { id: 'root', component: 'Column', children: ['missing', 'd'] },
        { id: 'd', component: 'Divider' },
      ]),
    )
    expect(renderOrder(tree)).toEqual(['root', 'd'])
  })

  it('순환은 한 번만 그리고 끊는다', () => {
    const tree = buildTree(
      map([
        { id: 'root', component: 'Column', children: ['a'] },
        { id: 'a', component: 'Column', children: ['b'] },
        { id: 'b', component: 'Column', children: ['a', 'root'] },
      ]),
    )
    expect(renderOrder(tree)).toEqual(['root', 'a', 'b'])
  })

  it('두 곳에서 가리킨 노드는 처음 자리에만', () => {
    const tree = buildTree(
      map([
        { id: 'root', component: 'Column', children: ['a', 'b'] },
        { id: 'a', component: 'Column', children: ['d'] },
        { id: 'b', component: 'Column', children: ['d'] },
        { id: 'd', component: 'Divider' },
      ]),
    )
    expect(renderOrder(tree)).toEqual(['root', 'a', 'd', 'b'])
  })

  it('모르는 컴포넌트는 하위와 함께 건너뛴다', () => {
    const unknown = { id: 'x', component: 'Iframe', children: ['d'] } as unknown as SurfaceComponent
    const tree = buildTree(
      map([
        { id: 'root', component: 'Column', children: ['x', 'd'] },
        unknown,
        { id: 'd', component: 'Divider' },
      ]),
    )
    expect(renderOrder(tree)).toEqual(['root', 'd'])
  })

  it('root가 없으면 null', () => {
    expect(buildTree(map([{ id: 'top', component: 'Divider' }]))).toBeNull()
  })

  it('깊이 8을 넘으면 자른다', () => {
    const list: SurfaceComponent[] = Array.from({ length: 12 }, (_, i) => ({
      id: i === 0 ? 'root' : `n${i}`,
      component: 'Column',
      children: [`n${i + 1}`],
    }))
    expect(renderOrder(buildTree(map(list)))).toHaveLength(9)
  })
})

describe('buildSurface', () => {
  const components: SurfaceComponent[] = [
    { id: 'root', component: 'Column', children: ['sum'] },
    { id: 'sum', component: 'Summary', text: { '@path': '/summary' } },
    { id: 'sum', component: 'Divider' },
  ]

  it('메시지 세 개로 상태를 만든다(같은 id는 앞의 것)', () => {
    const state = buildSurface(surface(components))
    expect(state?.surfaceId).toBe('advice-1')
    expect(state?.components.get('sum')?.component).toBe('Summary')
    expect(renderOrder(state?.tree ?? null)).toEqual(['root', 'sum'])
    expect(state && resolve(state.data, state.components.get('sum')?.text)).toBe('요약 글')
  })

  it('모르는 카탈로그·판·표면 id면 null', () => {
    expect(buildSurface(surface(components, { catalogId: 'https://example.com/other' }))).toBeNull()
    expect(buildSurface(surface(components, { catalogVersion: '2.0.0' }))).toBeNull()
    expect(
      buildSurface(
        surface(components, {
          components: { version: '1.0', updateComponents: { surfaceId: 'advice-2', components } },
        }),
      ),
    ).toBeNull()
  })
})
