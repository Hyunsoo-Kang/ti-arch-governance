import type { Schemas } from '@tig/api-client'
import { Milestone } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { SectionHead, stagger } from '@/shared/ui/record'
import { StatusBadge } from '@/shared/ui/status-badge'
import { DueText } from '../project-parts'
import { GATE_META } from '../project-tones'
import { isVersionStatus } from './detail-model'
import { EMPTY_BOX, ROW_PILL } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

type Gate = Schemas['GateProgressDto']

export function GatesSection({ gates, findings }: { gates: Gate[]; findings: Schemas['FindingTallyDto'] }) {
  const t = useTranslations('projects')
  const passed = gates.filter((g) => g.state === 'passed').length
  return (
    <section
      aria-labelledby="gates-title"
      className="m-fade-up flex scroll-mt-24 flex-col gap-3"
      style={stagger(1)}
    >
      <SectionHead
        id="gates-title"
        icon={Milestone}
        title={t('detail.gates')}
        meta={gates.length > 0 ? t('detail.gatesMeta', { passed, total: gates.length }) : undefined}
      />
      {gates.length === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('detail.noGates')} />
      ) : (
        <ol className="flex flex-col gap-0 md:grid md:grid-flow-col md:auto-cols-fr md:gap-3">
          {gates.map((g, i) => (
            <GateStep key={g.id} gate={g} last={i === gates.length - 1} />
          ))}
        </ol>
      )}
      {findings.open > 0 ? (
        <p className="text-xs text-muted">
          {t('detail.findings', { open: findings.open, overdue: findings.overdue })}
        </p>
      ) : null}
    </section>
  )
}

function GateStep({ gate: g, last }: { gate: Gate; last: boolean }) {
  const t = useTranslations('projects')
  const meta = GATE_META[g.state]
  const Icon = meta.icon
  return (
    <li className="relative flex gap-3 pb-4 md:flex-col md:gap-2 md:pb-0">
      {!last ? (
        <span
          aria-hidden
          className={cn(
            'absolute top-8 bottom-0 left-[15px] w-0.5 rounded-full md:top-[15px] md:right-[-12px] md:bottom-auto md:left-9 md:h-0.5 md:w-auto',
            g.state === 'passed' ? 'bg-st-accepted/50' : 'bg-surface-2',
          )}
        />
      ) : null}
      <span
        aria-hidden
        className={cn(
          'relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-background',
          meta.node,
          g.overdue && 'ring-st-rejected/25',
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="text-sm font-black text-foreground">{g.name}</h3>
          <span className={cn('text-xs font-bold', meta.tone)}>{t(`gateState.${g.state}`)}</span>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {g.dueOn ? (
            <>
              <span className="font-mono tabular-nums">{t('detail.planned', { date: g.dueOn })}</span>
              <DueText daysLeft={g.daysLeft} />
            </>
          ) : (
            <span>{t('detail.unplanned')}</span>
          )}
        </p>
        {g.reviews.length === 0 ? (
          <p className="text-xs text-muted">{t('detail.noReview')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {g.reviews.map((r) => (
              <GateReview key={r.code} review={r} />
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

function GateReview({ review: r }: { review: Schemas['GateReviewRefDto'] }) {
  const t = useTranslations('projects.detail')
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
      <Link href={routes.reviews.detail(r.code)} className="font-mono font-bold text-link hover:underline">
        {r.code}
      </Link>
      <span className="truncate text-foreground">{r.system.name}</span>
      {isVersionStatus(r.status) ? <StatusBadge status={r.status} className={ROW_PILL} /> : null}
      {r.result ? (
        <span className="text-[11px] font-bold text-st-accepted">{t(`result.${r.result}`)}</span>
      ) : null}
      {r.openFindings > 0 ? (
        <span className="text-[11px] text-st-needs">{t('openFindings', { n: r.openFindings })}</span>
      ) : null}
      {r.progressOnly ? <span className="text-[11px] text-muted">{t('progressOnly')}</span> : null}
    </li>
  )
}
