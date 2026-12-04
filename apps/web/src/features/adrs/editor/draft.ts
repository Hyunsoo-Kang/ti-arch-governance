import {
  TITLE_MAX,
  DOCUMENT_TEXT_MAX as CONTEXT_MAX,
  DOCUMENT_TEXT_MAX as RATIONALE_MAX,
  TECHNOLOGIES_MAX,
} from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import type { Scope, ScopeCode } from '@/shared/review/scope-picker'
import type { SystemRef } from '@/shared/ui/system-combobox'
import { type DraftOption, newOptionKey } from '../options-editor'

export type Version = Schemas['AdrVersionDto']

export const CONSEQUENCE_KEYS = ['positive', 'negative', 'risks'] as const

export interface Draft {
  title: string
  scope: Scope
  context: string
  drivers: string[]
  options: DraftOption[]
  decisionKey: string | null
  rationale: string
  consequences: Record<(typeof CONSEQUENCE_KEYS)[number], string[]>
  technologies: { id: string; name: string }[]
  systems: SystemRef[]
  grounds: string[]
  supersedes: string[]
}

export function draftOf(version: Version): Draft {
  const options = version.options.map((o) => ({
    key: newOptionKey(),
    no: o.no,
    name: o.name,
    description: o.description,
    pros: o.pros,
    cons: o.cons,
  }))
  return {
    title: version.title,
    scope:
      version.scope.kind === 'common'
        ? { kind: 'common' }
        : { kind: 'divisions', codes: (version.scope.codes ?? []) as ScopeCode[] },
    context: version.context,
    drivers: version.drivers,
    options,
    decisionKey: options.find((o) => o.no === version.decision?.optionNo)?.key ?? null,
    rationale: version.decision?.rationale ?? '',
    consequences: version.consequences,
    technologies: version.technologies,
    systems: version.systems,
    grounds: version.grounds.map((g) => g.citation),
    supersedes: version.supersedes.map((s) => s.code),
  }
}

export const isSavable = (draft: Draft) =>
  draft.title.trim().length > 0 && (draft.scope.kind === 'common' || draft.scope.codes.length > 0)

const filled = (lines: string[]) => lines.map((l) => l.trim()).filter(Boolean)

/** 이름 없는 대안과 빈 줄은 빼고, 결정은 보낸 대안의 번호(no:N) 또는 순서(index:N)로 가리킨다 */
export function bodyOf(draft: Draft) {
  const sent = draft.options.filter((o) => o.name.trim())
  const index = sent.findIndex((o) => o.key === draft.decisionKey)
  const chosen = sent[index]
  return {
    title: draft.title,
    scope: draft.scope,
    context: draft.context,
    drivers: filled(draft.drivers),
    options: sent.map((o) => ({
      ...(o.no !== undefined ? { no: o.no } : {}),
      name: o.name.trim(),
      description: o.description,
      pros: filled(o.pros),
      cons: filled(o.cons),
    })),
    decision: chosen
      ? {
          optionKey: chosen.no !== undefined ? `no:${chosen.no}` : `index:${index}`,
          rationale: draft.rationale,
        }
      : null,
    consequences: {
      positive: filled(draft.consequences.positive),
      negative: filled(draft.consequences.negative),
      risks: filled(draft.consequences.risks),
    },
    technologyIds: draft.technologies.map((x) => x.id),
    systemIds: draft.systems.map((x) => x.id),
    grounds: draft.grounds,
    supersedes: draft.supersedes,
  }
}

/** 서버는 번호 없는 대안에 보낸 순서대로 다음 번호를 매긴다. 화면 키 → 새 번호 */
export function newOptionNumbers(sent: Draft, saved: Version): Map<string, number> {
  const known = new Set(sent.options.flatMap((o) => (o.no === undefined ? [] : [o.no])))
  const fresh = saved.options
    .map((o) => o.no)
    .filter((no) => !known.has(no))
    .sort((a, b) => a - b)
  const keys = sent.options.filter((o) => o.no === undefined && o.name.trim()).map((o) => o.key)
  if (fresh.length === 0 || fresh.length !== keys.length) return new Map()
  return new Map(keys.map((key, i) => [key, fresh[i] ?? 0]))
}

export { TITLE_MAX, CONTEXT_MAX, RATIONALE_MAX, TECHNOLOGIES_MAX }
