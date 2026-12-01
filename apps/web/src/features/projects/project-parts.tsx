import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export function ProjectStatusBadge({ status }: { status: string }) {
  const t = useTranslations('projects.status')
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
        status === 'active' ? 'bg-st-accepted/12 text-st-accepted' : 'bg-surface-2 text-muted',
      )}
    >
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full', status === 'active' ? 'bg-st-accepted' : 'bg-muted')}
      />
      {status === 'active' ? t('active') : t('closed')}
    </span>
  )
}

export function ProjectPeriod({ startsOn, endsOn }: { startsOn: string | null; endsOn: string | null }) {
  const t = useTranslations('projects')
  if (!startsOn && !endsOn) return <span className="text-muted">—</span>
  return (
    <span className="font-mono text-xs text-foreground tabular-nums">
      {startsOn ?? '…'} – {endsOn ?? t('openEnded')}
    </span>
  )
}
