import { formatYearMonth } from '@/shared/ui/month-range-picker'

export type CycleChoice = { kind: 'existing'; id: string } | { kind: 'new' }

export const monthOf = (date: string | null) => (date ? formatYearMonth(date.slice(0, 7)) : '')

export const periodText = (start: string, end: string) => [start, end].filter(Boolean).join(' – ')
