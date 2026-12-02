/**
 * 거버넌스 카탈로그(009 contracts/governance-catalog.md). A2UI v1.0 화면에서 허용하는 컴포넌트·속성·동작·Label 규칙·한도의 유일한 기준.
 * 서버 검사기와 화면 DTO가 이 상수를 쓴다.
 */
import type { Section } from '../advice.js'

export const CATALOG_ID = 'https://tig.local/a2ui/governance/v1'
export const CATALOG_VERSION = '1.0.0'
export const A2UI_VERSION = '1.0'

export const LIMITS = { components: 200, depth: 8, labelChars: 40, tabs: { min: 2, max: 5 } } as const

export const COMPONENT_NAMES = [
  'Column',
  'Row',
  'Tabs',
  'Section',
  'Summary',
  'ScopeNote',
  'VerifiedDial',
  'ClaimList',
  'TechVerdictTable',
  'AlternativesCompare',
  'DecisionList',
  'SimilarList',
  'RiskTable',
  'Highlight',
  'ActionBar',
  'Button',
  'Divider',
  'RemainingClaims',
] as const
export type ComponentName = (typeof COMPONENT_NAMES)[number]

/** AI가 낼 수 없는 컴포넌트(시스템만 붙인다) */
export const SYSTEM_ONLY: ReadonlySet<ComponentName> = new Set(['RemainingClaims'])

/** 컴포넌트별 허용 속성(id·component 제외). 모르는 속성은 버린다 */
export const PROPS: Record<ComponentName, readonly string[]> = {
  Column: ['children', 'gap'],
  Row: ['children', 'gap', 'wrap'],
  Tabs: ['tabs'],
  Section: ['title', 'child', 'emphasis', 'tone'],
  Summary: ['text'],
  ScopeNote: ['text'],
  VerifiedDial: ['stats'],
  ClaimList: ['claims', 'variant'],
  TechVerdictTable: ['claims'],
  AlternativesCompare: ['claims'],
  DecisionList: ['claims'],
  SimilarList: ['claims'],
  RiskTable: ['claims', 'showQuestions'],
  Highlight: ['text', 'claim', 'tone'],
  ActionBar: ['children'],
  Button: ['label', 'variant', 'action'],
  Divider: [],
  RemainingClaims: ['claims'],
}

/** 고정 경로 바인딩 */
export const FIXED_PATH: Partial<Record<ComponentName, { prop: string; path: string }>> = {
  Summary: { prop: 'text', path: '/summary' },
  ScopeNote: { prop: 'text', path: '/scopeNote' },
  VerifiedDial: { prop: 'stats', path: '/stats' },
}

/** 주장 목록 컴포넌트가 받을 수 있는 구역(null이면 아무 구역) */
export const CLAIM_SECTIONS: Partial<Record<ComponentName, readonly Section[] | null>> = {
  ClaimList: null,
  TechVerdictTable: ['technologies'],
  AlternativesCompare: ['technologies'],
  DecisionList: ['decisions'],
  SimilarList: ['similar'],
  RiskTable: ['risks'],
  RemainingClaims: null,
}

export const ENUMS: Record<string, readonly string[]> = {
  gap: ['sm', 'md', 'lg'],
  emphasis: ['primary', 'default', 'subtle'],
  tone: ['neutral', 'info', 'warning', 'danger'],
  variant: ['list', 'cards', 'compact', 'primary', 'default'],
}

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
export const SECTION_TITLES: Record<Section | 'summary' | 'remaining', string> = {
  summary: '요약',
  principles: '적용할 원칙',
  technologies: '기술 판정',
  decisions: '참고할 결정',
  similar: '유사 시스템 리뷰·판정',
  risks: '리스크와 확인할 질문',
  remaining: '나머지 항목',
}

export const COMPONENT_ID = /^[A-Za-z_][A-Za-z0-9_]{0,40}$/
