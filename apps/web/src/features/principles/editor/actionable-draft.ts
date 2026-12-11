import type { Actionable } from '../body/body-model'
import { IMPACT_KEYS } from '../body/body-model'

export type ActionableDraft = Actionable
export type ListKey = 'benefits' | 'dos' | 'donts' | 'checks'
export type SectionId = 'statement' | 'why' | 'practice' | 'checks' | 'exceptions' | 'impacts' | 'response'

/** data-model PrincipleBodyV2 한도 */
export const LIMITS = {
  statement: 300,
  problem: 1000,
  item: 300,
  items: 12,
  conditions: 1000,
  process: 500,
  impact: 600,
} as const

/** 검토 요청에 필요한 구역(FR-002). 이름은 편집기 위쪽에서 따로 다룬다 */
export const REQUIRED = ['statement', 'problem', 'benefits', 'dos', 'checks', 'impacts'] as const
export type RequiredKey = (typeof REQUIRED)[number]

/** 요구사항 원칙(062)의 필수 구역: 요구사항 문장뿐. 세부 요구사항은 그에 딸린 선택 항목 */
export const REQUIRED_REQUIREMENT = ['statement'] as const satisfies readonly RequiredKey[]

export const requiredKeys = (requirement: boolean): readonly RequiredKey[] =>
  requirement ? REQUIRED_REQUIREMENT : REQUIRED

export function isFilled(draft: ActionableDraft, key: RequiredKey): boolean {
  switch (key) {
    case 'statement':
    case 'problem':
      return draft[key].trim().length > 0
    case 'impacts':
      return IMPACT_KEYS.some((k) => draft.impacts[k].trim())
    case 'benefits':
    case 'dos':
    case 'checks':
      return draft[key].some((item) => item.trim())
    default: {
      const never: never = key
      return never
    }
  }
}

export const SECTION_OF_FIELD: Partial<Record<string, SectionId>> = {
  statement: 'statement',
  problem: 'why',
  benefits: 'why',
  dos: 'practice',
  donts: 'practice',
  checks: 'checks',
  exceptions: 'exceptions',
  impacts: 'impacts',
  response: 'response',
}
