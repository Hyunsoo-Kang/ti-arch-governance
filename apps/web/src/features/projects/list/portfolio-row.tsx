import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { stagger } from '@/shared/ui/record'
import { ROW_SIGNALS_SHOWN, STAGGER_CAP } from '../project-limits'
import { HealthDot, PeriodBar, PhaseTrack, ProjectStatusBadge, useSignalText } from '../project-parts'
import { SIGNAL_TEXT } from '../project-tones'
import { Counts, NAME_LINK, NextGate } from './row-cells'

/** 포트폴리오 한 줄: 건강 → 이름·키·리드 → 단계 → 다음 게이트 → 기간 → 수. 이유는 이름 아래 한 줄 */
export function PortfolioRow({
  project: p,
  index,
}: {
  project: Schemas['ProjectListItemDto']
  index: number
}) {
  const t = useTranslations('projects')
  const signal = useSignalText()
  const closed = p.status === 'closed'
  const signals = p.summary.health.signals
  return (
    <li
      className="m-fade-up relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 transition-colors hover:bg-surface sm:px-5 md:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] md:gap-x-5"
      style={stagger(Math.min(index, STAGGER_CAP))}
    >
      <HealthDot level={p.summary.health.level} closed={closed} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <Link href={routes.projects.detail(p.id)} className={cn(NAME_LINK, 'truncate text-sm')}>
          {p.name}
        </Link>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className="font-mono">
            {p.divisionName}
            {p.client ? ` / ${p.client.name}` : ''} / {p.code}
          </span>
          <span aria-hidden>·</span>
          <span className="truncate">
            {p.leadArchitect ? t('row.lead', { name: p.leadArchitect.name }) : t('row.noLead')}
          </span>
        </span>
        {signals.length > 0 && !closed ? (
          <span className="mt-0.5 flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-xs">
            {signals.slice(0, ROW_SIGNALS_SHOWN).map((s) => (
              <span key={s.key} className={cn('font-bold', SIGNAL_TEXT[s.level])}>
                {signal(s)}
              </span>
            ))}
            {signals.length > ROW_SIGNALS_SHOWN ? (
              <span className="text-muted">{t('row.more', { n: signals.length - ROW_SIGNALS_SHOWN })}</span>
            ) : null}
          </span>
        ) : null}
      </div>
      <div className="md:hidden">{closed ? <ProjectStatusBadge status={p.status} /> : null}</div>
      <div className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-4 gap-y-2 md:contents">
        <span className="flex min-w-0 flex-col gap-1">
          <PhaseTrack phase={p.phase} closed={closed} />
        </span>
        <NextGate project={p} />
        <span className="flex min-w-24 flex-col gap-1">
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {p.endsOn ? t('row.until', { date: p.endsOn }) : t('openEnded')}
          </span>
          <PeriodBar pct={p.summary.period.elapsedPct} overrun={p.summary.period.overrun} />
        </span>
        <Counts project={p} />
      </div>
    </li>
  )
}
