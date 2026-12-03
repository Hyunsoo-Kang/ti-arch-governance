'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { SEVERITIES } from './finding-rules'

type Finding = Schemas['FindingDto']

const STRIPE = { high: 'bg-st-rejected', medium: 'bg-st-needs', low: 'bg-muted/40' } as const

export function SeverityMeter({ findings }: { findings: Finding[] }) {
  const t = useTranslations('reviews.findings')
  const open = findings.filter((f) => f.status === 'open' || f.status === 'resolved')
  if (findings.length === 0) return null
  const count = (s: Finding['severity']) => open.filter((f) => f.severity === s).length
  const high = count('high')
  const medium = count('medium')
  const low = count('low')
  const total = Math.max(findings.length, 1)
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="flex h-1.5 w-24 overflow-hidden rounded-full bg-st-accepted/30">
        {SEVERITIES.map((s) => (
          <span
            key={s}
            className={cn('h-full transition-[width] duration-700 ease-out', STRIPE[s])}
            style={{ width: `${(count(s) / total) * 100}%` }}
          />
        ))}
      </span>
      <span className="text-xs text-muted tabular-nums">{t('counts', { high, medium, low })}</span>
    </span>
  )
}
