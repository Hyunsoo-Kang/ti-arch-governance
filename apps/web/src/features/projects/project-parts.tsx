import { CircleCheck, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { type HealthLevel, PROJECT_PHASES, type ProjectPhase } from './project-filters'

/**
 * 프로젝트 화면 공통 조각(012): 건강 점·배지, 단계 진행 막대, 기한 표시, 기간 진척.
 * 색만으로 구분하지 않는다: 건강은 아이콘·글자, 단계는 칸 수·글자를 함께 쓴다.
 */

export const HEALTH_META: Record<HealthLevel, { icon: LucideIcon; text: string; dot: string; tint: string }> =
  {
    risk: { icon: OctagonAlert, text: 'text-st-rejected', dot: 'bg-st-rejected', tint: 'bg-st-rejected/10' },
    watch: { icon: TriangleAlert, text: 'text-st-needs', dot: 'bg-st-needs', tint: 'bg-st-needs/12' },
    ok: { icon: CircleCheck, text: 'text-st-accepted', dot: 'bg-st-accepted', tint: 'bg-st-accepted/10' },
  }

export const isHealth = (v: string): v is HealthLevel => v in HEALTH_META
export const isPhase = (v: string): v is ProjectPhase => (PROJECT_PHASES as readonly string[]).includes(v)

/** 건강 점. 위험은 동작 줄이기가 아니면 잔잔히 번진다 */
export function HealthDot({ level, closed = false }: { level: string; closed?: boolean }) {
  const t = useTranslations('projects.health')
  const meta = isHealth(level) && !closed ? HEALTH_META[level] : null
  return (
    <span
      className="relative inline-flex size-2.5 shrink-0"
      title={closed ? t('closed') : t(level as HealthLevel)}
    >
      {meta && level === 'risk' ? (
        <span
          aria-hidden
          className={cn('absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping', meta.dot)}
        />
      ) : null}
      <span aria-hidden className={cn('relative size-2.5 rounded-full', meta?.dot ?? 'bg-muted/50')} />
      <span className="sr-only">{closed ? t('closed') : t(level as HealthLevel)}</span>
    </span>
  )
}

export function HealthBadge({ level, className }: { level: string; className?: string }) {
  const t = useTranslations('projects.health')
  if (!isHealth(level)) return null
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
export function PhaseTrack({
  phase,
  closed = false,
  showLabel = true,
  className,
}: {
  phase: string
  closed?: boolean
  showLabel?: boolean
  className?: string
}) {
  const t = useTranslations('projects')
  const at = PROJECT_PHASES.indexOf(isPhase(phase) ? phase : 'planning')
  const label = t('phaseOf', { phase: t(`phase.${PROJECT_PHASES[at] ?? 'planning'}`), n: at + 1 })
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>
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
      {showLabel ? (
        <span aria-hidden className="truncate text-xs font-bold text-foreground">
          {t(`phase.${PROJECT_PHASES[at] ?? 'planning'}`)}
        </span>
      ) : null}
    </span>
  )
}

/** 남은 일수: D-n / D-day / n일 지남 */
export function DueText({ daysLeft, className }: { daysLeft: number | null; className?: string }) {
  const t = useTranslations('projects.due')
  if (daysLeft === null) return null
  return (
    <span
      className={cn(
        'font-mono text-xs font-bold whitespace-nowrap tabular-nums',
        daysLeft < 0 ? 'text-st-rejected' : daysLeft <= 14 ? 'text-st-needs' : 'text-muted',
        className,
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

export function ProjectStatusBadge({ status, className }: { status: string; className?: string }) {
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

/** 건강 신호 한 줄 문구 */
export function useSignalText() {
  const t = useTranslations('projects.signal')
  return (signal: { key: string; count: number }) =>
    t.has(signal.key) ? t(signal.key as 'gate_overdue', { count: signal.count }) : signal.key
}
