import type { Schemas } from '@tig/api-client'
import { Check, Cpu, type LucideIcon, Users, Wallet, X } from 'lucide-react'

export type Actionable = Schemas['PrincipleActionableDto']
export type ImpactKey = keyof Actionable['impacts']
export type PracticeKind = 'dos' | 'donts'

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
  ].join(' ')
}

export const filledImpacts = (impacts: Actionable['impacts']): ImpactKey[] =>
  IMPACT_KEYS.filter((k) => impacts[k].trim())

export const hasException = ({ conditions, process }: Actionable['exceptions']): boolean =>
  Boolean(conditions.trim() || process.trim())

export function citedHref(citation: string): string | null {
  const match = /^((ADR|REV)-[A-Z0-9-]+)@v(\d+)/.exec(citation)
  if (!match) return null
  const [, code, type, versionNo] = match
  return `/${type === 'ADR' ? 'adrs' : 'reviews'}/${code}?v=${versionNo}`
}

export type LinkView = Schemas['LinkDto']
export const IMPACT_COLS = ['', '', 'sm:grid-cols-2', 'sm:grid-cols-3'] as const
