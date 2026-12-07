import type { Schemas } from '@tig/api-client'
import { AlarmClock, ClipboardCheck, Route, ShieldAlert, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { formatRate } from '@/shared/lib/format-rate'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { GRADE_TEXT, GradeBadge, StageBadge, StageDots } from './dashboard/grade-marks'
import { listHref } from './dashboard/list-filters'
import { routes } from '@/shared/lib/routes'
import { EmptyState, type EmptyVariant } from '@/shared/ui/empty-state'

type SystemCompliance = Schemas['SystemComplianceDto']
type Progress = Schemas['AssessmentProgressDto']

export function SystemTabs({
  systemId,
  active,
  name,
}: {
  systemId: string
  active: 'reviews' | 'compliance'
  name: string | null
}) {
  const t = useTranslations('compliance.views.system')
  const tabs = [
    { key: 'reviews', href: routes.systems.reviews(systemId, { name }), icon: Route, label: t('tabReviews') },
    {
      key: 'compliance',
      href: routes.systems.compliance(systemId, { name }),
      icon: ClipboardCheck,
      label: t('tabCompliance'),
    },
  ] as const
  return (
    <nav aria-label={t('tabs')} className="flex gap-1 border-b">
      {tabs.map((tab) => {
        const on = tab.key === active
        const Icon = tab.icon
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative -mb-px inline-flex h-11 items-center gap-1.5 border-b-2 px-3.5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              on ? 'border-primary text-brand' : 'border-transparent text-muted hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="size-4" />
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function SystemComplianceView({
  systemId,
  data,
  today,
}: {
  systemId: string
  data: SystemCompliance
  today: string
}) {
  const t = useTranslations('compliance.views.system')
  const tTime = useTranslations('common.time')
  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="sys-trend-title" className="flex flex-col gap-4">
        <Heading
          id="sys-trend-title"
          icon={<TrendingUp aria-hidden className="size-4" />}
          title={t('trendTitle')}
          lead={t('trendLead')}
          more={
            <Link
              href={listHref({ systemId })}
              className="text-xs font-bold text-link underline-offset-4 hover:underline"
            >
              {t('allAssessments')}
            </Link>
          }
        />
        {data.trend.length === 0 ? <Empty>{t('trendEmpty')}</Empty> : <TrendChart points={data.trend} />}
      </section>

      <section aria-labelledby="sys-progress-title" className="flex flex-col gap-3">
        <Heading
          id="sys-progress-title"
          icon={<ClipboardCheck aria-hidden className="size-4" />}
          title={t('inProgressTitle')}
          count={data.inProgress.length}
        />
        {data.inProgress.length === 0 ? (
          <Empty>{t('inProgressEmpty')}</Empty>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {data.inProgress.map((a) => (
              <li key={a.code}>
                <Link
                  href={routes.compliance.detail(a.code)}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-sm transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span className="font-mono text-xs font-bold text-muted">{a.code}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {a.title}
                    <span className="ml-2 text-xs text-muted">{a.campaign?.name ?? t('adhoc')}</span>
                  </span>
                  <StageBadge stage={a.stage} />
                  {a.stages.length > 0 ? <StageDots stages={a.stages} /> : null}
                  {a.overdue ? (
                    <span className="text-[11px] font-black text-st-rejected">{t('overdue')}</span>
                  ) : null}
                  <span className="text-xs text-muted tabular-nums">
                    {formatRelative(a.updatedAt, tTime)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="sys-exc-title" className="flex flex-col gap-3">
          <Heading
            id="sys-exc-title"
            icon={<ShieldAlert aria-hidden className="size-4" />}
            title={t('exceptionsTitle')}
            count={data.exceptions.length}
          />
          {data.exceptions.length === 0 ? (
            <Empty variant="done">{t('exceptionsEmpty')}</Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border">
              {data.exceptions.map((e) => (
                <li key={`${e.assessmentCode}-${e.itemKey}`}>
                  <Link
                    href={routes.compliance.detail(e.assessmentCode)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="font-mono text-xs font-bold text-muted">
                      {e.assessmentCode} {e.itemKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {e.kind === 'adr' && e.adr ? (
                        <span className="font-mono text-xs font-bold text-link">{e.adr}</span>
                      ) : (
                        (e.reason ?? t('ownException'))
                      )}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-xs tabular-nums',
                        e.expiringSoon ? 'font-black text-st-needs' : 'text-muted',
                      )}
                    >
                      {e.expiresOn ? t('until', { date: e.expiresOn }) : t('noExpiry')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="sys-act-title" className="flex flex-col gap-3">
          <Heading
            id="sys-act-title"
            icon={<AlarmClock aria-hidden className="size-4" />}
            title={t('actionsTitle')}
            count={data.actions.length}
          />
          {data.actions.length === 0 ? (
            <Empty variant="done">{t('actionsEmpty')}</Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border">
              {data.actions.map((a) => (
                <li key={`${a.assessmentCode}-${a.no}`}>
                  <Link
                    href={routes.compliance.action(a.assessmentCode, a.no)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="font-mono text-xs font-bold text-muted">
                      {a.assessmentCode} A-{a.no}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {a.title ?? ''}
                      {a.assignee ? <span className="ml-2 text-xs text-muted">{a.assignee.name}</span> : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{t(`actionStatus.${a.status}`)}</span>
                    <span
                      className={cn(
                        'shrink-0 text-xs tabular-nums',
                        a.overdue || a.dueOn < today ? 'font-black text-st-rejected' : 'text-muted',
                      )}
                    >
                      {t('dueOn', { date: a.dueOn })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

const W = 720
const H = 220
const PAD = { top: 18, right: 28, bottom: 28, left: 44 }

/** 그림은 장식이고 같은 내용을 그림 아래 순서 목록으로도 읽는다 */
function TrendChart({ points }: { points: Progress[] }) {
  const t = useTranslations('compliance.views.system')
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (innerW * i) / (points.length - 1))
  const y = (rate: number | null) => PAD.top + innerH * (1 - (rate ?? 0) / 1000)
  const rated = points.map((p, i) => ({ p, i })).filter(({ p }) => p.rate !== null)
  const line = rated.map(({ p, i }, k) => `${k === 0 ? 'M' : 'L'} ${x(i)} ${y(p.rate)}`).join(' ')
  const area =
    rated.length > 1
      ? `${line} L ${x(rated.at(-1)?.i ?? 0)} ${PAD.top + innerH} L ${x(rated[0]?.i ?? 0)} ${PAD.top + innerH} Z`
      : ''
  const label = (p: Progress) => p.campaign?.name ?? t('adhoc')

  return (
    <div className="flex flex-col gap-4">
      <div className="relative overflow-x-auto rounded-2xl border bg-surface/60 px-2 py-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="m-wipe-right h-auto w-full min-w-[480px] text-primary"
          style={{ animationDuration: '1200ms' }}
          aria-hidden
        >
          <defs>
            <linearGradient id="sys-trend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 250, 500, 750, 1000].map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(v)}
                y2={y(v)}
                className="stroke-current text-muted/25"
                strokeDasharray={v === 0 ? undefined : '3 5'}
              />
              <text
                x={PAD.left - 8}
                y={y(v) + 4}
                textAnchor="end"
                className="fill-current text-[11px] text-muted"
              >
                {v / 10}%
              </text>
            </g>
          ))}
          {area ? <path d={area} fill="url(#sys-trend-fill)" /> : null}
          {line ? (
            <path d={line} fill="none" className="stroke-current" strokeWidth={2.5} strokeLinejoin="round" />
          ) : null}
          {points.map((p, i) => (
            <g key={p.code} className={GRADE_TEXT[p.grade ?? 'none']}>
              <circle cx={x(i)} cy={y(p.rate)} r={9} className="fill-current opacity-20" />
              <circle
                cx={x(i)}
                cy={y(p.rate)}
                r={5}
                className="fill-current stroke-background"
                strokeWidth={2}
              />
              <text
                x={x(i)}
                y={y(p.rate) - 14}
                textAnchor="middle"
                className="fill-current text-[12px] font-black"
              >
                {formatRate(p.rate)}
              </text>
              <text
                x={x(i)}
                y={H - 8}
                textAnchor="middle"
                className="fill-current text-[11px] font-bold text-muted"
              >
                {label(p).length > 14 ? `${label(p).slice(0, 13)}…` : label(p)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ol aria-label={t('trendList')} className="flex flex-wrap gap-2">
        {points.map((p, i) => (
          <li key={p.code} className="m-wipe-right" style={{ animationDelay: `${300 + i * 90}ms` }}>
            <Link
              href={routes.compliance.detail(p.code)}
              className="flex items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1.5 text-xs transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <GradeBadge grade={p.grade} />
              <span className="font-bold">{label(p)}</span>
              <span className="font-mono text-muted">{p.code}</span>
              <span className="font-black tabular-nums">{formatRate(p.rate)}</span>
              {p.needsReview ? <NeedsReviewBadge /> : null}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Heading({
  id,
  icon,
  title,
  lead,
  count,
  more,
}: {
  id: string
  icon: ReactNode
  title: string
  lead?: string
  count?: number
  more?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="flex items-center gap-2 text-lg font-black text-brand">
          {icon}
          {title}
          {count !== undefined ? (
            <span className="text-sm font-bold text-muted tabular-nums">{count}</span>
          ) : null}
        </h2>
        {lead ? <p className="text-xs text-muted">{lead}</p> : null}
      </div>
      {more ? <span className="ml-auto">{more}</span> : null}
    </div>
  )
}

function Empty({ children, variant }: { children: ReactNode; variant?: EmptyVariant }) {
  return <EmptyState compact variant={variant} className="rounded-xl border border-dashed" title={children} />
}
