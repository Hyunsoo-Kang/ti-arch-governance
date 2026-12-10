import type { Schemas } from '@tig/api-client'
import { Check, Cpu, type LucideIcon, Users, Wallet, X } from 'lucide-react'
import { parseCitation } from '@/shared/lib/artifact-code'

export type Actionable = Schemas['PrincipleActionableDto']
export type ImpactKey = keyof Actionable['impacts']
export type PracticeKind = 'dos' | 'donts'
export type RequirementResponse = Actionable['response']

export const EMPTY_RESPONSE: RequirementResponse = { goal: '', strategies: [], tasks: [], risks: [] }

/** 대응 전략 행 수(전략·Task·위험) */
export const responseRows = (r: RequirementResponse): number =>
  r.strategies.length + r.tasks.length + r.risks.length

export const hasResponse = (r: RequirementResponse): boolean => Boolean(r.goal.trim()) || responseRows(r) > 0

export function responseText(r: RequirementResponse): string[] {
  return [
    r.goal,
    ...r.strategies.flatMap((x) => [x.title, x.detail]),
    ...r.tasks.flatMap((x) => [x.title, x.detail]),
    ...r.risks.flatMap((x) => [x.risk, x.mitigation]),
  ]
}

export const IMPACT_KEYS = ['organization', 'technology', 'cost'] as const satisfies readonly ImpactKey[]
export const IMPACT_ICONS: Record<ImpactKey, LucideIcon> = {
  organization: Users,
  technology: Cpu,
  cost: Wallet,
}
export const LEGACY_FIELDS = ['statement', 'rationale', 'implications'] as const
export const PRACTICE_KINDS = ['dos', 'donts'] as const satisfies readonly PracticeKind[]
export const PRACTICE_ICON: Record<PracticeKind, LucideIcon> = { dos: Check, donts: X }

export function actionableText(a: Actionable): string {
  return [
    a.statement,
    a.problem,
    ...a.benefits,
    ...a.dos,
    ...a.donts,
    ...a.checks,
    a.exceptions.conditions,
    a.exceptions.process,
    ...IMPACT_KEYS.map((k) => a.impacts[k]),
    ...responseText(a.response),
  ].join(' ')
}

export const filledImpacts = (impacts: Actionable['impacts']): ImpactKey[] =>
  IMPACT_KEYS.filter((k) => impacts[k].trim())

export const hasException = ({ conditions, process }: Actionable['exceptions']): boolean =>
  Boolean(conditions.trim() || process.trim())

export function citedHref(text: string): string | null {
  const citation = parseCitation(text)
  if (!citation || (citation.type !== 'ADR' && citation.type !== 'REV')) return null
  return `/${citation.type === 'ADR' ? 'adrs' : 'reviews'}/${citation.code}?v=${citation.versionNo}`
}

export type LinkView = Schemas['LinkDto']
export const IMPACT_COLS = ['', '', 'sm:grid-cols-2', 'sm:grid-cols-3'] as const
