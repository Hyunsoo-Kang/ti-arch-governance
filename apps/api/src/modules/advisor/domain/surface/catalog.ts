/**
 * 거버넌스 카탈로그(009 contracts/governance-catalog.md). A2UI v1.0 화면에서 허용하는 컴포넌트·속성·동작·Label 규칙·한도의 유일한 기준.
 * 서버 검사기와 화면 DTO가 이 상수를 쓴다.
 */
import type { Section } from '../advice.js'
import type { ComponentProp, Tone } from './component.js'

export const CATALOG_ID = 'https://tig.local/a2ui/governance/v1'
export const CATALOG_VERSION = '1.0.0'
export const A2UI_VERSION = '1.0'

export const LIMITS = { components: 200, depth: 8, labelChars: 40, tabs: { min: 2, max: 5 } } as const

export type ComponentRole = 'container' | 'structure' | 'content' | 'placement'

export interface ComponentSpec {
  readonly role: ComponentRole
  readonly props: readonly ComponentProp[]
  readonly claimSections?: readonly Section[] | 'any'
  readonly fixedPath?: { readonly prop: 'text' | 'stats'; readonly path: string }
  readonly systemOnly?: true
  readonly tones?: readonly Tone[]
  readonly variants?: readonly string[]
}

const SPECS = {
  Column: { role: 'container', props: ['children', 'gap'] },
  Row: { role: 'container', props: ['children', 'gap', 'wrap'] },
  Tabs: { role: 'structure', props: ['tabs'] },
  Section: {
    role: 'structure',
    props: ['title', 'child', 'emphasis', 'tone'],
    tones: ['neutral', 'info', 'warning', 'danger'],
  },
  Summary: { role: 'content', props: ['text'], fixedPath: { prop: 'text', path: '/summary' } },
  ScopeNote: { role: 'content', props: ['text'], fixedPath: { prop: 'text', path: '/scopeNote' } },
  VerifiedDial: { role: 'content', props: ['stats'], fixedPath: { prop: 'stats', path: '/stats' } },
  ClaimList: {
    role: 'placement',
    props: ['claims', 'variant'],
    claimSections: 'any',
    variants: ['list', 'cards', 'compact'],
  },
  TechVerdictTable: { role: 'placement', props: ['claims'], claimSections: ['technologies'] },
  AlternativesCompare: { role: 'content', props: ['claims'], claimSections: ['technologies'] },
  DecisionList: { role: 'placement', props: ['claims'], claimSections: ['decisions'] },
  SimilarList: { role: 'placement', props: ['claims'], claimSections: ['similar'] },
  RiskTable: { role: 'placement', props: ['claims', 'showQuestions'], claimSections: ['risks'] },
  Highlight: { role: 'content', props: ['text', 'claim', 'tone'], tones: ['info', 'warning', 'danger'] },
  ActionBar: { role: 'structure', props: ['children'] },
  Button: { role: 'structure', props: ['label', 'variant', 'action'], variants: ['primary', 'default'] },
  Divider: { role: 'structure', props: [] },
  RemainingClaims: { role: 'placement', props: ['claims'], claimSections: 'any', systemOnly: true },
} as const satisfies Record<string, ComponentSpec>

export type ComponentName = keyof typeof SPECS

export const COMPONENTS: Readonly<Record<ComponentName, ComponentSpec>> = SPECS

export const COMPONENT_NAMES = Object.keys(SPECS) as readonly ComponentName[]

const namesWhere = (test: (spec: ComponentSpec) => boolean): ReadonlySet<ComponentName> =>
  new Set(COMPONENT_NAMES.filter((name) => test(COMPONENTS[name])))

/** 주장을 "놓는" 컴포넌트. 모든 주장은 이 가운데 정확히 한 곳에 나온다 */
export const PLACEMENT = namesWhere((spec) => spec.role === 'placement')
/** 제목 있는 구획 안에 있어야 하는 내용 블록 */
export const CONTENT = namesWhere((spec) => spec.role === 'placement' || spec.role === 'content')
export const CONTAINERS = namesWhere((spec) => spec.role === 'container')

/** 결과 화면 동작(FR-013). 서버로 보내지 않고 007 사람 확인 흐름을 연다 */
export const ACTIONS = ['open_adr_draft', 'add_ground', 'regenerate', 'feedback'] as const
export type ActionName = (typeof ACTIONS)[number]

export const DROP_REASONS = [
  'unknown_component',
  'unknown_property',
  'bad_reference',
  'bad_claim',
  'bad_label',
  'bad_action',
  'forbidden_action',
  'duplicate_claim',
  'limit',
] as const
export type DropReason = (typeof DROP_REASONS)[number]

/** 구역 기본 제목(Label이 버려졌을 때) */
export const SECTION_TITLES: Readonly<Record<Section | 'summary' | 'remaining', string>> = {
  summary: '요약',
  principles: '적용할 원칙',
  technologies: '기술 판정',
  decisions: '참고할 결정',
  similar: '유사 시스템 리뷰·판정',
  risks: '리스크와 확인할 질문',
  current: '현행 시스템 위험',
  directions: '제안 방향',
  questions: '확인할 질문',
  assumptions: '가정',
  gaps: '정해야 할 것(근거 없음)',
  remaining: '나머지 항목',
}

/** 요약 구획 제목 — 사전영업은 미팅 브리프, RFP는 권고서의 결론(047) */
export const SUMMARY_TITLES = { presales: '브리프 요약', rfp: '결론' } as const

export const COMPONENT_ID = /^[A-Za-z_][A-Za-z0-9_]{0,40}$/
