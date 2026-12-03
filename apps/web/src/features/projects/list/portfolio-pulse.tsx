import type { Schemas } from '@tig/api-client'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { stagger } from '@/shared/ui/record'
import { HEALTH_LEVELS, PROJECT_PHASES, type ProjectFilters, type ProjectPhase } from '../project-filters'
import { HEALTH_META } from '../project-tones'

const HEALTH_OPTIONS = ['all', ...HEALTH_LEVELS] as const

const barHeightPct = (count: number, max: number) => (count === 0 ? 8 : 22 + (count / max) * 78)

/** 단계 분포 띠(눌러서 단계로 거름) + 건강 묶음(위험·주의·양호) */
export function PortfolioPulse({
  facets,
  phase,
  health,
  onPhase,
  onHealth,
}: {
  facets: Schemas['ProjectFacetsDto'] | null
  phase: ProjectFilters['phase']
  health: ProjectFilters['health']
  onPhase: (phase: ProjectPhase) => void
  onHealth: (health: ProjectFilters['health']) => void
}) {
  const t = useTranslations('projects')
  const counts = PROJECT_PHASES.map((p) => facets?.phase[p] ?? 0)
  const max = Math.max(1, ...counts)
  return (
    <section
      aria-label={t('pulse.title')}
      className="grid gap-4 rounded-2xl bg-surface px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-xs font-bold tracking-wide text-muted">{t('pulse.title')}</h2>
          {/* 단계를 고른 뒤 전체로 돌아가는 길: 막대를 다시 눌러도 풀리지만 눈에 보이는 단추를 둔다 */}
          {phase !== 'all' ? (
            <span className="m-rise inline-flex items-center gap-2 text-xs">
              <span className="font-bold text-brand">
                {t('pulse.filtering', { phase: t(`phase.${phase}`) })}
              </span>
              <button
                type="button"
                onClick={() => onPhase(phase)}
                className="inline-flex h-6 items-center gap-1 rounded-full bg-primary/10 px-2.5 font-bold text-primary hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X aria-hidden className="size-3" />
                {t('pulse.showAll')}
              </button>
            </span>
          ) : null}
        </div>
        <div role="group" aria-label={t('filter.phase')} className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {PROJECT_PHASES.map((p, i) => {
            const count = counts[i] ?? 0
            const on = phase === p
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => onPhase(p)}
                className={cn(
                  'group flex min-w-0 flex-col items-stretch gap-1.5 rounded-lg px-1 pt-1 pb-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  on ? 'bg-background shadow-[0_0_0_1px_var(--primary)]' : 'hover:bg-background',
                )}
              >
                <span aria-hidden className="flex h-10 items-end">
                  <span
                    className={cn(
                      'm-grow-y block w-full rounded-md',
                      count === 0
                        ? 'bg-surface-2'
                        : on
                          ? 'bg-primary'
                          : 'bg-primary/35 group-hover:bg-primary/60',
                    )}
                    style={{ height: `${barHeightPct(count, max)}%`, ...stagger(i) }}
                  />
                </span>
                <span className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-bold text-foreground">{t(`phase.${p}`)} </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {count}
                    <span className="sr-only">{t('pulse.unit')}</span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div role="radiogroup" aria-label={t('filter.health')} className="flex flex-wrap gap-1.5">
        {HEALTH_OPTIONS.map((level) => {
          const on = health === level
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onHealth(level)}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                on
                  ? 'bg-background text-foreground shadow-[0_0_0_1px_var(--primary)]'
                  : 'text-muted hover:bg-background hover:text-foreground',
              )}
            >
              {level === 'all' ? (
                t('all')
              ) : (
                <>
                  <span aria-hidden className={cn('size-2 rounded-full', HEALTH_META[level].dot)} />
                  {t(`health.${level}`)}
                  <span className="font-mono text-xs tabular-nums">{facets?.health[level] ?? 0}</span>
                </>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
