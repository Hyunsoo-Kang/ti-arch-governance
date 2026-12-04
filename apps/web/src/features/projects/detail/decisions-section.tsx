import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, GitBranch } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { AreaTag, SectionHead, stagger } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { DECISIONS_SHOWN } from '../project-limits'
import { projectRefOf } from '@/shared/lib/project-ref'
import { DECISION_BAR } from '../project-tones'
import { isVersionStatus, sharePct } from './detail-model'
import { EMPTY_BOX, ROW_PILL } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

type Decisions = Schemas['ProjectDecisionsDto']

export function DecisionsSection({
  decisions,
  project,
}: {
  decisions: Decisions
  project: Schemas['ProjectDto']
}) {
  const t = useTranslations('projects.detail')
  return (
    <section aria-labelledby="adrs-title" className="m-fade-up flex flex-col gap-3" style={stagger(2)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionHead
          id="adrs-title"
          icon={GitBranch}
          title={t('decisions')}
          meta={decisions.total > 0 ? t('count', { n: decisions.total }) : undefined}
        />
        {decisions.total > 0 ? (
          <Link
            href={routes.adrs.list({ project: projectRefOf(project), includeRetired: true })}
            className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            {t('openList')}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
      {decisions.total === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noDecisions')} />
      ) : (
        <>
          <DecisionMix decisions={decisions} />
          <ol className="divide-y rounded-xl bg-background">
            {decisions.items.slice(0, DECISIONS_SHOWN).map((a) => (
              <DecisionRow key={a.code} item={a} />
            ))}
          </ol>
          {decisions.items.length > DECISIONS_SHOWN ? (
            <p className="text-xs text-muted">
              {t('moreDecisions', { n: decisions.items.length - DECISIONS_SHOWN })}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

function DecisionMix({ decisions }: { decisions: Decisions }) {
  const t = useTranslations('projects.detail')
  const ts = useTranslations('status')
  const parts = DECISION_BAR.filter((p) => decisions.counts[p.key] > 0)
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
        {parts.map((p, i) => (
          <span
            key={p.key}
            className={cn('m-grow-x h-full first:rounded-l-full last:rounded-r-full', p.tone)}
            style={{ width: `${sharePct(decisions.counts[p.key], decisions.total)}%`, ...stagger(i) }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((p) => (
          <li key={p.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', p.tone)} />
            {ts(p.key)}
            <span className="font-mono font-bold tabular-nums">{decisions.counts[p.key]}</span>
          </li>
        ))}
        {decisions.needsReview > 0 ? (
          <li className="inline-flex items-center gap-1.5 font-bold text-st-needs">
            {t('needsReview', { n: decisions.needsReview })}
          </li>
        ) : null}
      </ul>
    </div>
  )
}

function DecisionRow({ item: a }: { item: Schemas['DecisionItemDto'] }) {
  return (
    <li className="relative flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 transition-colors hover:bg-surface sm:flex-nowrap">
      <span className="w-20 shrink-0 font-mono text-xs text-muted">{a.code}</span>
      {a.area ? <AreaTag area={a.area} /> : null}
      <Link
        href={routes.adrs.detail(a.code)}
        className="min-w-0 flex-1 basis-40 truncate text-sm font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
      >
        {a.title}
      </Link>
      <span className="flex shrink-0 items-center gap-1.5">
        {a.needsReview ? <NeedsReviewBadge className={ROW_PILL} /> : null}
        {isVersionStatus(a.status) ? <StatusBadge status={a.status} className={ROW_PILL} /> : null}
      </span>
    </li>
  )
}
