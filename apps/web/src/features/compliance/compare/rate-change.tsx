import type { Schemas } from '@tig/api-client'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { formatRate } from '@/shared/lib/format-rate'
import { GradeBadge } from '../dashboard/grade-marks'

type Side = Schemas['CompareSideDto']

export async function RateChange({ from, to }: { from: Side; to: Side }) {
  const t = await getTranslations('compliance.views.compare')
  const delta = from.score.rate !== null && to.score.rate !== null ? to.score.rate - from.score.rate : null
  const side = (s: Side, label: string) => (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[11px] font-bold tracking-wide text-muted">{label}</span>
      <span className="truncate font-mono text-xs font-bold">{s.citation}</span>
      <span className="flex items-center gap-2">
        <span className="text-3xl leading-none font-black tabular-nums">{formatRate(s.score.rate)}</span>
        <GradeBadge grade={s.score.grade} />
      </span>
      <span className="text-xs text-muted tabular-nums">
        {t('counts', {
          compliant: s.score.counts.compliant,
          noncompliant: s.score.counts.noncompliant,
          exception: s.score.counts.exception,
          na: s.score.counts.na,
        })}
      </span>
    </div>
  )
  return (
    <section
      aria-label={t('rateChange')}
      className="grid items-center gap-6 rounded-2xl border bg-background p-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {side(from, t('before'))}
      <span
        className={cn(
          'flex items-center gap-1.5 justify-self-center rounded-full px-3 py-1.5 text-sm font-black tabular-nums',
          delta === null || delta === 0
            ? 'bg-surface-2 text-muted'
            : delta > 0
              ? 'bg-st-accepted/12 text-st-accepted'
              : 'bg-st-rejected/10 text-st-rejected',
        )}
      >
        {delta !== null && delta < 0 ? (
          <TrendingDown aria-hidden className="size-4" />
        ) : (
          <TrendingUp aria-hidden className="size-4" />
        )}
        {delta === null ? '—' : t('delta', { value: `${delta > 0 ? '+' : ''}${(delta / 10).toFixed(1)}` })}
      </span>
      {side(to, t('after'))}
    </section>
  )
}
