import { kstMidnight } from '@/shared/lib/datetime'

export const PERIODS = ['today', 'week', 'month', 'all'] as const
export type Period = (typeof PERIODS)[number]

export const KINDS = ['all', 'auth', 'role', 'user', 'artifact'] as const
export type Kind = (typeof KINDS)[number]

const DAY = 86_400_000

export function periodStart(period: Period, now = new Date()): string | undefined {
  if (period === 'all') return undefined
  if (period === 'today') return new Date(kstMidnight(now.getTime())).toISOString()
  return new Date(now.getTime() - (period === 'week' ? 7 : 30) * DAY).toISOString()
}

export function actionPrefix(kind: Kind): string | undefined {
  return kind === 'all' ? undefined : `${kind}.`
}

export const isPeriod = (value: string): value is Period => PERIODS.some((p) => p === value)
export const isKind = (value: string): value is Kind => KINDS.some((k) => k === value)
