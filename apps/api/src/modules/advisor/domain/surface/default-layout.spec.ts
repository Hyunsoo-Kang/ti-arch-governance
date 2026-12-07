import { describe, expect, it } from 'vitest'
import { SECTION_TITLES } from './catalog.js'
import type { SurfaceDataIndex } from './component.js'
import { defaultLayout } from './default-layout.js'
import { placedKeys, preorder, sanitizeLayout } from './sanitize.js'

const data = (scopeNote: string | null, risks: string[] = ['R-1']): SurfaceDataIndex => ({
  scopeNote,
  claims: {
    'P-1': { section: 'principles' },
    'T-1': { section: 'technologies', stance: 'avoid', technology: { name: 'CentOS' } },
    'T-2': { section: 'technologies', stance: 'recommend', technology: { name: 'Rocky Linux' } },
    'D-1': { section: 'decisions' },
    ...Object.fromEntries(risks.map((k) => [k, { section: 'risks' as const }])),
  },
  sections: {
    principles: ['P-1'],
    technologies: ['T-1', 'T-2'],
    decisions: ['D-1'],
    similar: [],
    risks,
    current: [],
    directions: [],
    questions: [],
    assumptions: [],
    gaps: [],
  },
})

describe('defaultLayout (007 다섯 구역 순서)', () => {
  it('요약·확인률 → 원칙 → 기술 판정(+대체 비교) → 결정 → 리스크, 빈 구역은 없다', () => {
    const layout = defaultLayout(data('근거 부족'))
    const sections = preorder(layout).filter((c) => c.component === 'Section')
    expect(sections.map((s) => s.title)).toEqual([
      SECTION_TITLES.summary,
      SECTION_TITLES.principles,
      SECTION_TITLES.technologies,
      SECTION_TITLES.decisions,
      SECTION_TITLES.risks,
    ])
    expect(layout.find((c) => c.component === 'AlternativesCompare')?.claims).toEqual(['T-1'])
    expect(layout.find((c) => c.component === 'RiskTable')?.showQuestions).toBe(true)
    expect(layout.some((c) => c.component === 'ScopeNote')).toBe(true)
    expect(placedKeys(layout)).toEqual(['P-1', 'T-1', 'T-2', 'D-1', 'R-1'])
  })

  it('스스로 검사기를 버린 것 없이 통과한다', () => {
    for (const d of [data(null), data('근거 부족'), data(null, [])]) {
      const layout = defaultLayout(d)
      const result = sanitizeLayout(layout, d)
      expect(result).toMatchObject({ fallback: null, dropped: {} })
      expect(result.components).toHaveLength(layout.length)
      expect(new Set(result.components.map((c) => c.id))).toEqual(new Set(layout.map((c) => c.id)))
    }
  })

  it('대체 비교할 기술이 없으면 판정표만, 주장이 없으면 요약만', () => {
    const plain: SurfaceDataIndex = {
      scopeNote: null,
      claims: { 'T-1': { section: 'technologies', stance: 'recommend', technology: { name: 'Rocky' } } },
      sections: {
        principles: [],
        technologies: ['T-1'],
        decisions: [],
        similar: [],
        risks: [],
        current: [],
        directions: [],
        questions: [],
        assumptions: [],
        gaps: [],
      },
    }
    expect(defaultLayout(plain).some((c) => c.component === 'AlternativesCompare')).toBe(false)
    const empty = defaultLayout({
      ...plain,
      claims: {},
      sections: { ...plain.sections, technologies: [] },
    })
    expect(empty.find((c) => c.id === 'root')?.children).toEqual(['s_summary'])
  })
})

describe('defaultLayout 단계별 순서 (047)', () => {
  it('사전영업은 현행 위험 → 제안 방향(카드) → 질문 → 가정 → 리스크 순', () => {
    const presales: SurfaceDataIndex = {
      scopeNote: null,
      claims: {
        'C-1': { section: 'current' },
        'O-1': { section: 'directions' },
        'Q-1': { section: 'questions' },
        'A-1': { section: 'assumptions' },
        'R-1': { section: 'risks' },
      },
      sections: {
        principles: [],
        technologies: [],
        decisions: [],
        similar: [],
        risks: ['R-1'],
        current: ['C-1'],
        directions: ['O-1'],
        questions: ['Q-1'],
        assumptions: ['A-1'],
        gaps: [],
      },
    }
    const out = defaultLayout(presales, 'presales')
    expect(out.find((c) => c.id === 'root')?.children).toEqual([
      's_summary',
      's_current',
      's_directions',
      's_questions',
      's_assumptions',
      's_risks',
    ])
    expect(out.find((c) => c.id === 'l_directions')).toMatchObject({
      component: 'ClaimList',
      variant: 'cards',
    })
  })
})
