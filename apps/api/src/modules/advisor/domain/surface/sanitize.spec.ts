import { describe, expect, it } from 'vitest'
import { SECTION_TITLES } from './catalog.js'
import type { Component, SurfaceDataIndex } from './component.js'
import { checkLabel, placedKeys, sanitizeLayout, shownKeys } from './sanitize.js'

const fixture = (scopeNote: string | null = null): SurfaceDataIndex => ({
  scopeNote,
  claims: {
    'P-1': { section: 'principles' },
    'T-1': {
      section: 'technologies',
      stance: 'avoid',
      technology: { name: 'CentOS' },
      baselineVerdict: { status: 'forbidden', item: 'BSL-TA-0001@v1 #1' },
    },
    'T-2': { section: 'technologies', stance: 'recommend', technology: { name: 'Rocky Linux' } },
    'D-1': { section: 'decisions' },
    'S-1': { section: 'similar' },
    'R-1': { section: 'risks' },
  },
  sections: {
    principles: ['P-1'],
    technologies: ['T-1', 'T-2'],
    decisions: ['D-1'],
    similar: ['S-1'],
    risks: ['R-1'],
    current: [],
    directions: [],
    questions: [],
    assumptions: [],
    gaps: [],
  },
})

const ALL = ['P-1', 'T-1', 'T-2', 'D-1', 'S-1', 'R-1']

/** 정상 배치: 기술 판정 먼저 */
const good = (): Record<string, unknown>[] => [
  { id: 'root', component: 'Column', children: ['s_tech', 's_risk', 'bar'] },
  { id: 's_tech', component: 'Section', title: '기술 판정', child: 'tech' },
  { id: 'tech', component: 'TechVerdictTable', claims: ['T-1', 'T-2'] },
  { id: 's_risk', component: 'Section', title: '리스크', child: 'risk' },
  { id: 'risk', component: 'RiskTable', claims: ['R-1'], showQuestions: true },
  { id: 'bar', component: 'ActionBar', children: ['adr'] },
  {
    id: 'adr',
    component: 'Button',
    label: '결정 초안 만들기',
    action: { event: { name: 'open_adr_draft', context: { claims: ['T-1'] } } },
  },
]

const byId = (components: Component[], id: string) => components.find((c) => c.id === id)
const once = (components: Component[]) => {
  const keys = placedKeys(components)
  expect([...keys].sort()).toEqual([...ALL].sort())
}

describe('sanitizeLayout (contracts/governance-catalog.md 검사 순서)', () => {
  it('정상 배치는 그대로 두고, 빠진 주장은 "나머지 항목" 구획으로 root 끝에 붙인다', () => {
    const result = sanitizeLayout(good(), fixture())
    expect(result.fallback).toBeNull()
    expect(result.dropped).toEqual({})
    expect(result.components[0]?.id).toBe('root')
    const root = byId(result.components, 'root')
    expect(root?.children?.slice(0, 3)).toEqual(['s_tech', 's_risk', 'bar'])
    const remaining = byId(result.components, root?.children?.[3] ?? '')
    expect(remaining).toMatchObject({ component: 'Section', title: SECTION_TITLES.remaining })
    expect(byId(result.components, remaining?.child ?? '')).toMatchObject({
      component: 'RemainingClaims',
      claims: ['P-1', 'D-1', 'S-1'],
    })
    once(result.components)
  })

  it('형식이 아니면 invalid, 비었으면 empty, root가 없으면 invalid', () => {
    expect(sanitizeLayout('nope', fixture()).fallback).toBe('invalid')
    expect(sanitizeLayout({ components: [] }, fixture()).fallback).toBe('empty')
    expect(sanitizeLayout([], fixture()).fallback).toBe('empty')
    const noRoot = sanitizeLayout(
      [{ id: 'top', component: 'Section', title: '기술', child: 'tech' }, good()[2]],
      fixture(),
    )
    expect(noRoot).toMatchObject({ fallback: 'invalid', components: [] })
    // 내용 없이 묶음뿐
    expect(sanitizeLayout([{ id: 'root', component: 'Column', children: [] }], fixture()).fallback).toBe(
      'empty',
    )
    // 내용이 모두 버려짐
    const allBad = sanitizeLayout(
      [
        { id: 'root', component: 'Column', children: ['x'] },
        { id: 'x', component: 'ClaimList', claims: ['NOPE-1'] },
      ],
      fixture(),
    )
    expect(allBad).toMatchObject({ fallback: 'empty', dropped: { bad_claim: 1 } })
  })

  it('카탈로그에 없는 컴포넌트·시스템 전용 컴포넌트는 unknown_component, 모르는 속성은 unknown_property', () => {
    const layout = good()
    layout.push(
      { id: 'chart', component: 'Chart', data: [1, 2] },
      { id: 'rest', component: 'RemainingClaims', claims: ['P-1'] },
    )
    ;(layout[0] as { children: string[] }).children.push('chart', 'rest')
    layout[2] = { ...layout[2], href: 'https://evil.example.com', onClick: 'x' }
    layout[4] = { ...layout[4], showQuestions: 'yes' }
    const result = sanitizeLayout(layout, fixture())
    expect(result.dropped).toEqual({ unknown_component: 2, unknown_property: 3 })
    expect(result.components.some((c) => c.id === 'chart' || c.id === 'rest')).toBe(false)
    expect(byId(result.components, 'tech')).toEqual({
      id: 'tech',
      component: 'TechVerdictTable',
      claims: ['T-1', 'T-2'],
    })
    expect(JSON.stringify(result.components)).not.toContain('evil')
    once(result.components)
  })

  it('없는 주장·구역이 다른 주장·대체 비교에 못 오는 주장은 bad_claim, 고정 경로가 아니면 경로로 바꾼다', () => {
    const result = sanitizeLayout(
      [
        { id: 'root', component: 'Column', children: ['s1', 's2', 's3'] },
        { id: 's1', component: 'Section', title: '판정', child: 'c1' },
        { id: 'c1', component: 'Column', children: ['tech', 'alt'] },
        { id: 'tech', component: 'TechVerdictTable', claims: ['T-1', 'R-1', 'X-9'] },
        { id: 'alt', component: 'AlternativesCompare', claims: ['T-1', 'T-2'] },
        { id: 's2', component: 'Section', title: '요약', child: 'sum' },
        { id: 'sum', component: 'Summary', text: 'CentOS는 안전합니다' },
        { id: 's3', component: 'Section', title: '확인률', child: 'dial' },
        { id: 'dial', component: 'VerifiedDial', stats: { '@path': '/claims' } },
      ],
      fixture(),
    )
    expect(result.dropped).toEqual({ bad_claim: 5 })
    expect(byId(result.components, 'tech')?.claims).toEqual(['T-1'])
    expect(byId(result.components, 'alt')?.claims).toEqual(['T-1'])
    expect(byId(result.components, 'sum')?.text).toEqual({ '@path': '/summary' })
    expect(byId(result.components, 'dial')?.stats).toEqual({ '@path': '/stats' })
    once(result.components)
  })

  it('ScopeNote는 값이 없으면 빼고, 있으면 경로로 남긴다', () => {
    const layout = [
      { id: 'root', component: 'Column', children: ['s'] },
      { id: 's', component: 'Section', title: '안내', child: 'col' },
      { id: 'col', component: 'Column', children: ['note', 'list'] },
      { id: 'note', component: 'ScopeNote' },
      { id: 'list', component: 'ClaimList', claims: ['P-1'] },
    ]
    expect(byId(sanitizeLayout(layout, fixture()).components, 'note')).toBeUndefined()
    expect(byId(sanitizeLayout(layout, fixture('근거 부족')).components, 'note')).toMatchObject({
      text: { '@path': '/scopeNote' },
    })
  })

  it('Label: 숫자·인용·⟦⟧·URL·기술 이름·41자·줄바꿈은 버린다', () => {
    const techs = ['CentOS', 'Rocky Linux']
    expect(checkLabel(' 먼저 바꿀 것 ', techs)).toBe('먼저 바꿀 것')
    for (const bad of [
      '리스크 3건',
      '근거 BSL-TA-0003@v2',
      '⟦의견⟧',
      'www.example.com 참고',
      'https://x',
      'centos 교체',
      'rocky linux 권장',
      '가'.repeat(41),
      '두 줄\n제목',
      '',
      '   ',
      42,
    ])
      expect(checkLabel(bad, techs)).toBeNull()
    expect(checkLabel('가'.repeat(40), techs)).not.toBeNull()
  })

  it('나쁜 구획·탭 제목은 기본 제목으로 바꾸고, 나쁜 강조·버튼 글은 그 컴포넌트를 버린다(bad_label)', () => {
    const result = sanitizeLayout(
      [
        { id: 'root', component: 'Column', children: ['s_tech', 'tabs', 'hl', 'bar'] },
        { id: 's_tech', component: 'Section', title: 'CentOS 판정 3건', child: 'tech' },
        { id: 'tech', component: 'TechVerdictTable', claims: ['T-1', 'T-2'] },
        {
          id: 'tabs',
          component: 'Tabs',
          tabs: [
            { title: '리스크 2개', child: 'risk' },
            { title: '결정', child: 'dec' },
          ],
        },
        { id: 'risk', component: 'RiskTable', claims: ['R-1'] },
        { id: 'dec', component: 'DecisionList', claims: ['D-1'] },
        { id: 'hl', component: 'Highlight', text: '금지 1건', claim: 'T-1', tone: 'danger' },
        { id: 'bar', component: 'ActionBar', children: ['b1'] },
        { id: 'b1', component: 'Button', label: 'https://x.com', action: { event: { name: 'feedback' } } },
      ],
      fixture(),
    )
    expect(result.dropped).toEqual({ bad_label: 4 })
    expect(byId(result.components, 's_tech')?.title).toBe(SECTION_TITLES.technologies)
    expect(byId(result.components, 'tabs')?.tabs).toEqual([
      { title: SECTION_TITLES.risks, child: 'risk' },
      { title: '결정', child: 'dec' },
    ])
    expect(byId(result.components, 'hl')).toBeUndefined()
    expect(byId(result.components, 'b1')).toBeUndefined()
    // 버튼이 없어진 ActionBar도 없어진다
    expect(byId(result.components, 'bar')).toBeUndefined()
    once(result.components)
  })

  it('강조는 주장을 가리켜야 하고(bad_claim), 놓임으로 세지 않는다', () => {
    const layout = good()
    ;(layout[0] as { children: string[] }).children.unshift('s_hl')
    layout.push(
      { id: 's_hl', component: 'Section', title: '먼저 볼 것', child: 'hl_col' },
      { id: 'hl_col', component: 'Column', children: ['hl', 'hl_bad'] },
      { id: 'hl', component: 'Highlight', text: '바꿔야 할 기술', claim: 'T-1', tone: 'danger' },
      { id: 'hl_bad', component: 'Highlight', text: '없는 주장', claim: 'Z-1' },
    )
    const result = sanitizeLayout(layout, fixture())
    expect(result.dropped).toEqual({ bad_claim: 1 })
    expect(byId(result.components, 'hl')).toMatchObject({ claim: 'T-1' })
    expect(byId(result.components, 'tech')?.claims).toEqual(['T-1', 'T-2'])
    once(result.components)
  })

  it('대체 비교·강조에만 나온 주장은 보인 것으로 쳐서 "나머지 항목"에 다시 넣지 않는다(실제 Claude 배치 회귀)', () => {
    const layout: Record<string, unknown>[] = [
      { id: 'root', component: 'Column', children: ['s_tech'] },
      { id: 's_tech', component: 'Section', title: '기술 판정', child: 'col' },
      { id: 'col', component: 'Column', children: ['hl', 'alt', 'table'] },
      { id: 'hl', component: 'Highlight', text: '바꿔야 할 기술', claim: 'T-1' },
      { id: 'alt', component: 'AlternativesCompare', claims: ['T-1'] },
      { id: 'table', component: 'TechVerdictTable', claims: ['T-2'] },
    ]
    const result = sanitizeLayout(layout, fixture())
    const remaining = result.components.find((c) => c.component === 'RemainingClaims')
    expect(remaining?.claims).toEqual(['P-1', 'D-1', 'S-1', 'R-1'])
    expect(new Set(shownKeys(result.components))).toEqual(new Set(ALL))
  })

  it('허용 목록 밖 동작은 forbidden_action, 모양이 틀리거나 없는 주장을 담은 동작은 bad_action', () => {
    const layout = good()
    ;(layout[5] as { children: string[] }).children.push('b2', 'b3', 'b4', 'b5')
    layout.push(
      {
        id: 'b2',
        component: 'Button',
        label: '모두 지우기',
        action: { event: { name: 'delete_everything' } },
      },
      { id: 'b3', component: 'Button', label: '열기', action: { url: 'https://x' } },
      {
        id: 'b4',
        component: 'Button',
        label: '근거 넣기',
        action: { event: { name: 'add_ground', context: { claims: ['T-1', 'NOPE'] } } },
      },
      { id: 'b5', component: 'Button', label: '평가', action: { event: { name: 'feedback' } } },
    )
    const result = sanitizeLayout(layout, fixture())
    expect(result.dropped).toEqual({ forbidden_action: 1, bad_action: 2 })
    expect(byId(result.components, 'bar')?.children).toEqual(['adr', 'b5'])
    expect(byId(result.components, 'adr')?.action).toEqual({
      event: { name: 'open_adr_draft', context: { claims: ['T-1'] } },
    })
  })

  it('ActionBar에는 Button만, 없는 id 참조·중복 id·잘못된 id는 bad_reference', () => {
    const layout = good()
    ;(layout[0] as { children: string[] }).children.push('ghost')
    ;(layout[5] as { children: string[] }).children.push('tech_dup')
    layout.push(
      { id: 'tech', component: 'ClaimList', claims: ['P-1'] },
      { id: '1bad id', component: 'Divider' },
      { id: 'tech_dup', component: 'Divider' },
    )
    const result = sanitizeLayout(layout, fixture())
    // ghost 1 + ActionBar 안 Divider 1 + 중복 id 1 + 잘못된 id 1 + 닿지 않는 Divider 1
    expect(result.dropped).toEqual({ bad_reference: 5 })
    expect(byId(result.components, 'tech')?.component).toBe('TechVerdictTable')
    once(result.components)
  })

  it('순환·여러 부모는 bad_reference로 끊는다', () => {
    const result = sanitizeLayout(
      [
        { id: 'root', component: 'Column', children: ['a', 'b'] },
        { id: 'a', component: 'Column', children: ['s', 'root'] },
        { id: 'b', component: 'Column', children: ['s', 'b'] },
        { id: 's', component: 'Section', title: '원칙', child: 'list' },
        { id: 'list', component: 'ClaimList', claims: ['P-1'] },
      ],
      fixture(),
    )
    expect(result.fallback).toBeNull()
    expect(result.dropped).toEqual({ bad_reference: 3 })
    expect(byId(result.components, 'b')).toBeUndefined()
    once(result.components)
  })

  it('같은 주장은 처음 나온 곳에만(duplicate_claim), 비게 된 목록·구획은 없어진다', () => {
    const layout = good()
    ;(layout[0] as { children: string[] }).children.push('s_dup')
    layout.push(
      { id: 's_dup', component: 'Section', title: '다시', child: 'dup' },
      { id: 'dup', component: 'ClaimList', claims: ['T-1', 'T-2', 'T-2'] },
      { id: 'list2', component: 'ClaimList', claims: ['R-1', 'P-1'] },
    )
    ;(layout[0] as { children: string[] }).children.push('s_list2')
    layout.push({ id: 's_list2', component: 'Section', title: '원칙', child: 'list2' })
    const result = sanitizeLayout(layout, fixture())
    // 같은 목록 안 T-2 1 + 앞서 나온 T-1·T-2 2 + R-1 1
    expect(result.dropped).toEqual({ duplicate_claim: 4 })
    expect(byId(result.components, 's_dup')).toBeUndefined()
    expect(byId(result.components, 'list2')?.claims).toEqual(['P-1'])
    once(result.components)
  })

  it('구획 밖 내용 블록은 기본 제목 구획으로 감싸고, root가 묶음이 아니면 Column으로 감싼다', () => {
    const wrapped = sanitizeLayout(
      [
        { id: 'root', component: 'Column', children: ['risk'] },
        { id: 'risk', component: 'RiskTable', claims: ['R-1'] },
      ],
      fixture(),
    )
    const root = byId(wrapped.components, 'root')
    const section = byId(wrapped.components, root?.children?.[0] ?? '')
    expect(section).toMatchObject({ component: 'Section', title: SECTION_TITLES.risks, child: 'risk' })
    once(wrapped.components)

    const single = sanitizeLayout([{ id: 'root', component: 'TechVerdictTable', claims: ['T-1'] }], fixture())
    expect(single.fallback).toBeNull()
    expect(byId(single.components, 'root')?.component).toBe('Column')
    expect(byId(single.components, 'root_body')?.claims).toEqual(['T-1'])
    once(single.components)
  })

  it('한도: 컴포넌트 수와 깊이를 넘는 것은 limit으로 버리고 결과는 200개 이하', () => {
    const many: Record<string, unknown>[] = [
      { id: 'root', component: 'Column', children: ['s'] },
      { id: 's', component: 'Section', title: '원칙', child: 'list' },
      { id: 'list', component: 'ClaimList', claims: ['P-1'] },
    ]
    for (let i = 0; i < 250; i++) many.push({ id: `d${i}`, component: 'Divider' })
    ;(many[0] as { children: string[] }).children.push(...many.slice(3).map((c) => c['id'] as string))
    const big = sanitizeLayout(many, fixture())
    expect(big.dropped.limit).toBe(many.length - 197)
    expect(big.components.length).toBeLessThanOrEqual(200)
    once(big.components)

    // root(1) → c1 … c6(7) → Section(8) → 목록(9): 목록이 깊이를 넘는다
    const deep: Record<string, unknown>[] = [{ id: 'root', component: 'Column', children: ['c1'] }]
    for (let i = 1; i <= 6; i++)
      deep.push({ id: `c${i}`, component: 'Column', children: [i < 6 ? `c${i + 1}` : 's'] })
    deep.push(
      { id: 's', component: 'Section', title: '원칙', child: 'list' },
      { id: 'list', component: 'ClaimList', claims: ['P-1'] },
      { id: 's_ok', component: 'Section', title: '판정', child: 'tech' },
      { id: 'tech', component: 'TechVerdictTable', claims: ['T-1'] },
    )
    ;(deep[0] as { children: string[] }).children.push('s_ok')
    const cut = sanitizeLayout(deep, fixture())
    expect(cut.dropped).toEqual({ limit: 1 })
    expect(byId(cut.components, 'list')).toBeUndefined()
    expect(byId(cut.components, 'c1')).toBeUndefined()
    once(cut.components)
  })
})
