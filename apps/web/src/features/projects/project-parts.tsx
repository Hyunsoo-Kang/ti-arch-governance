import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { type HealthLevel, PROJECT_PHASES, type ProjectPhase } from './project-filters'
import { DUE_SOON_DAYS } from './project-limits'
import { HEALTH_META } from './project-tones'

/** 건강 점. 위험은 동작 줄이기가 아니면 잔잔히 번진다 */
export function HealthDot({ level, closed = false }: { level: HealthLevel; closed?: boolean }) {
  const t = useTranslations('projects.health')
  const meta = closed ? null : HEALTH_META[level]
  return (
    <span className="relative inline-flex size-2.5 shrink-0" title={closed ? t('closed') : t(level)}>
      {meta && level === 'risk' ? (
        <span
          aria-hidden
          className={cn('absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping', meta.dot)}
        />
      ) : null}
      <span aria-hidden className={cn('relative size-2.5 rounded-full', meta?.dot ?? 'bg-muted/50')} />
      <span className="sr-only">{closed ? t('closed') : t(level)}</span>
    </span>
  )
}

export function HealthBadge({ level, className }: { level: HealthLevel; className?: string }) {
  const t = useTranslations('projects.health')
  const { icon: Icon, text, tint } = HEALTH_META[level]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        text,
        tint,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(level)}
    </span>
  )
}

/** 단계 진행 막대: 일곱 칸, 지난 단계는 채우고 지금 단계는 진하게. 화면 읽기는 "단계 설계(3/7)" */
export function PhaseTrack({ phase, closed = false }: { phase: ProjectPhase; closed?: boolean }) {
  const t = useTranslations('projects')
  const at = PROJECT_PHASES.indexOf(phase)
  const label = t('phaseOf', { phase: t(`phase.${phase}`), n: at + 1 })
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span role="img" aria-label={label} className="flex shrink-0 items-center gap-0.5">
        {PROJECT_PHASES.map((p, i) => (
          <span
            key={p}
            className={cn(
              'h-1.5 w-3 rounded-full transition-colors duration-500',
              i < at && (closed ? 'bg-muted/50' : 'bg-primary/45'),
              i === at && (closed ? 'bg-muted' : 'bg-primary'),
              i > at && 'bg-surface-2',
            )}
          />
        ))}
      </span>
      <span aria-hidden className="truncate text-xs font-bold text-foreground">
        {t(`phase.${phase}`)}
      </span>
    </span>
  )
}

/** 남은 일수: D-n / D-day / n일 지남 */
export function DueText({ daysLeft }: { daysLeft: number | null }) {
  const t = useTranslations('projects.due')
  if (daysLeft === null) return null
  return (
    <span
      className={cn(
        'font-mono text-xs font-bold whitespace-nowrap tabular-nums',
        daysLeft < 0 ? 'text-st-rejected' : daysLeft <= DUE_SOON_DAYS ? 'text-st-needs' : 'text-muted',
      )}
    >
      {daysLeft < 0
        ? t('overdue', { n: -daysLeft })
        : daysLeft === 0
          ? t('today')
          : t('left', { n: daysLeft })}
    </span>
  )
}

/** 기간 진척 막대(오늘이 기간의 어디쯤인지) */
export function PeriodBar({
  pct,
  overrun,
  className,
}: {
  pct: number | null
  overrun: boolean
  className?: string
}) {
  if (pct === null) return null
  return (
    <span aria-hidden className={cn('block h-1 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <span
        className={cn('m-grow-x block h-full rounded-full', overrun ? 'bg-st-rejected' : 'bg-primary/70')}
        style={{ width: `${pct}%` }}
      />
    </span>
  )
}

export function ProjectStatusBadge({
  status,
  className,
}: {
  status: Schemas['ProjectStatus']
  className?: string
}) {
  const t = useTranslations('projects.status')
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
        status === 'active' ? 'bg-st-accepted/12 text-st-accepted' : 'bg-surface-2 text-muted',
        className,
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

export function useSignalText() {
  const t = useTranslations('projects.signal')
  return (signal: Pick<Schemas['HealthSignalDto'], 'key' | 'count'>) =>
    t.has(signal.key) ? t(signal.key, { count: signal.count }) : signal.key
}
