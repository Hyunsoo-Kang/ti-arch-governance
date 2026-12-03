import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, GitBranch, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { daysFromKstToday } from '@/shared/lib/datetime'
import { DueText } from '../project-parts'

type Item = Schemas['ProjectListItemDto']

export const NAME_LINK =
  'font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset'

export function NextGate({ project }: { project: Item }) {
  const t = useTranslations('projects.row')
  const s = project.summary
  if (project.status === 'closed') return <span className="text-xs text-muted">—</span>
  if (!s.nextGate)
    return (
      <span className="text-xs text-muted">
        {s.gatesTotal > 0 && s.gatesPassed === s.gatesTotal ? t('allPassed') : t('noGate')}
      </span>
    )
  const days = s.nextGate.dueOn ? daysFromKstToday(s.nextGate.dueOn) : null
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-xs font-bold text-foreground">{s.nextGate.name}</span>
      {days !== null ? (
        <DueText daysLeft={days} />
      ) : (
        <span className="text-[11px] text-muted">{t('unplanned')}</span>
      )}
    </span>
  )
}

export function Counts({ project }: { project: Item }) {
  const t = useTranslations('projects.row')
  const c = project.summary.counts
  return (
    <span className="flex items-center gap-2.5 font-mono text-xs text-muted tabular-nums">
      <span className="sr-only">
        {t('counts', { adrs: c.adrs, reviews: c.reviews, assessments: c.assessments })}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <GitBranch className="size-3.5" />
        {c.adrs}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <ClipboardCheck className="size-3.5" />
        {c.reviews}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <ShieldCheck className="size-3.5" />
        {c.assessments}
      </span>
    </span>
  )
}
