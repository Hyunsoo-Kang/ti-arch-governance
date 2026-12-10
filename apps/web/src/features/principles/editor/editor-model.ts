import {
  TITLE_MAX as NAME_MAX,
  DOCUMENT_TEXT_MAX as LEGACY_FIELD_MAX,
  isRequirementPrinciple,
} from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import { type Scope, scopeOf, scopeReady } from '@/shared/review/scope-picker'
import { EMPTY_RESPONSE } from '../body/body-model'
import { type SectionKey, v2Texts } from '../principle-sections'
import type { ActionableDraft } from './actionable-draft'

type Version = Schemas['PrincipleVersionDto']

interface DraftBase {
  name: string
  scope: Scope
}
/** 이전 형식(`principle@1`) 초안: 010 이전에 만든 초안만 */
export interface LegacyDraft extends DraftBase {
  statement: string
  rationale: string
  implications: string
}
export type ActionableDraftFull = DraftBase & ActionableDraft
export type Draft = LegacyDraft | ActionableDraftFull

export const isActionableDraft = (draft: Draft): draft is ActionableDraftFull => 'problem' in draft

export function draftOf(version: Version): Draft {
  const base: DraftBase = {
    name: version.name,
    scope: scopeOf(version.scope),
  }
  if (version.bodySchema === 'principle@2') {
    const a = version.actionable
    return {
      ...base,
      statement: a?.statement ?? version.statement,
      problem: a?.problem ?? '',
      benefits: a?.benefits ?? [],
      dos: a?.dos ?? [],
      donts: a?.donts ?? [],
      checks: a?.checks ?? [],
      exceptions: { conditions: a?.exceptions.conditions ?? '', process: a?.exceptions.process ?? '' },
      impacts: {
        organization: a?.impacts.organization ?? '',
        technology: a?.impacts.technology ?? '',
        cost: a?.impacts.cost ?? '',
      },
      response: a?.response ?? EMPTY_RESPONSE,
    }
  }
  return {
    ...base,
    statement: version.statement,
    rationale: version.rationale,
    implications: version.implications,
  }
}

/** 충돌 대화상자 칸: 구역 글 단위로 비교한다 */
export function conflictTexts(draft: Draft): Partial<Record<SectionKey, string>> {
  if (isActionableDraft(draft)) return v2Texts(draft)
  return { statement: draft.statement, problem: draft.rationale, dos: draft.implications }
}

export const scopeIsValid = (scope: Scope) => scopeReady(scope)

/** 요구사항 원칙(061): 고객사 범위이고 이름이 `[번호]`로 시작. 대응 전략 구역을 보인다 */
export const isRequirementDraft = (draft: Draft): boolean =>
  isRequirementPrinciple(draft.name, draft.scope.kind)

export { NAME_MAX, LEGACY_FIELD_MAX }
