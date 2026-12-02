import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { MiniBars, Meter, Sparkline } from './charts'
import { CountUp } from './count-up'
import {
  loadComplianceDashboard,
  loadHealth,
  loadOpenFindingReviews,
  loadSunsets,
  loadWorkItems,
} from './load'
import { RingGauge } from './ring-gauge'
import { type DashboardScope, formatRate, withDivision } from './scope'
import { arrivals, daysUntil, toQueue } from './work-buckets'

/**
 * 핵심 지표 한 칸: 이름, 굴러가는 큰 숫자, 보조 줄, 작은 그림. 칸 전체가 해당 목록으로 가는 링크다.
 */
function Tile({
  href,
  label,
  value,
  sub,
  accent,
  chart,
  index,
}: {
  href: string
  label: string
  value: number | null
  sub: ReactNode
  accent: string
  chart?: ReactNode
  index: number
}) {
  return (
    <Link
      href={href}
      className="group relative flex h-full min-h-[8.5rem] flex-col gap-1 overflow-hidden rounded-xl border bg-surface p-3.5 shadow-card transition-colors hover:border-primary"
    >
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-0.5 bg-current', accent)} />
      <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <span aria-hidden className={cn('size-1.5 rounded-full bg-current', accent)} />
        {label}
      </span>
      <span
        className="m-fade-up text-3xl leading-none font-black text-brand"
        style={{ '--d': `${index * 70}ms` } as CSSProperties}
      >
        {value === null ? '—' : <CountUp value={value} />}
      </span>
      <span className="truncate text-[11px] text-muted">{sub}</span>
      {chart ? <span className={cn('mt-auto pt-1.5', accent)}>{chart}</span> : null}
    </Link>
  )
}

export function TileSkeleton() {
  return (
    <div aria-hidden className="flex min-h-[8.5rem] flex-col gap-2.5 rounded-xl border bg-surface p-3.5">
      <Skeleton className="h-2.5 w-[72px] opacity-60" />
      <Skeleton className="h-7 w-[48px]" />
      <Skeleton className="h-2.5 w-[110px] opacity-60" />
      <Skeleton className="mt-auto h-6 w-full rounded-md opacity-50" />
    </div>
  )
}

/** 점 띠: 건수만큼 점(최대 n개), 남는 자리는 빈 점 */
function Dots({ count, max = 14, label }: { count: number; max?: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="flex flex-wrap gap-1">
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cn('size-2 rounded-full', i < count ? 'bg-current' : 'bg-surface-2')}
          style={{ opacity: i < count ? 1 - (i / max) * 0.5 : 1 }}
        />
      ))}
    </span>
  )
}

export async function WorkTile({ scope }: { scope: DashboardScope }) {
  const [t, items] = await Promise.all([getTranslations('home.dashboard.kpi'), loadWorkItems(scope.division)])
  const rows = items ? toQueue(items, scope.now) : []
  const trend = items ? arrivals(items, scope.now) : []
  return (
    <Tile
      index={0}
      href="#work-title"
      label={t('work')}
      value={items ? rows.length : null}
      accent="text-primary"
      sub={t('workSub', {
        overdue: rows.filter((r) => r.bucket === 'overdue').length,
        soon: rows.filter((r) => r.bucket === 'soon').length,
      })}
      chart={
        items ? (
          <Sparkline values={trend} label={t('workTrend', { values: trend.join(', ') })} delay={200} />
        ) : null
      }
    />
  )
}

export async function PendingTile({ scope }: { scope: DashboardScope }) {
  const [t, ta, health, cmp] = await Promise.all([
    getTranslations('home.dashboard.kpi'),
    getTranslations('home.dashboard.areas'),
    loadHealth(scope.division),
    loadComplianceDashboard(scope.division),
  ])
  const parts = [
    { key: 'PRN', value: health?.PRN['in_review'] ?? 0, fill: 'bg-primary' },
    { key: 'BSL', value: health?.BSL['in_review'] ?? 0, fill: 'bg-st-waiver' },
    { key: 'ADR', value: health?.ADR['in_review'] ?? 0, fill: 'bg-st-superseded' },
    { key: 'REV', value: health?.REV['in_review'] ?? 0, fill: 'bg-st-review' },
    {
      key: 'CMP',
      value: (cmp?.progress['in_review'] ?? 0) + (cmp?.progress['self_submitted'] ?? 0),
      fill: 'bg-st-accepted',
    },
  ]
  const total = parts.reduce((n, p) => n + p.value, 0)
  return (
    <Tile
      index={1}
      href="#health-title"
      label={t('pending')}
      value={health ? total : null}
      accent="text-st-review"
      sub={t('pendingSub')}
      chart={
        <MiniBars
          values={parts}
          showKeys
          label={t('pendingBars', {
            parts: parts.map((p) => `${ta(p.key)} ${p.value}`).join(', '),
          })}
          delay={250}
        />
      }
    />
  )
}

export async function FindingsTile({ scope }: { scope: DashboardScope }) {
  const [t, open, health] = await Promise.all([
    getTranslations('home.dashboard.kpi'),
    loadOpenFindingReviews(scope.division),
    loadHealth(scope.division),
  ])
  const reviews = health ? Object.values(health.REV).reduce((n, v) => n + v, 0) : 0
  return (
    <Tile
      index={2}
      href={withDivision('/reviews?open=1', scope.division)}
      label={t('findings')}
      value={open}
      accent="text-st-needs"
      sub={t('findingsSub', { total: reviews })}
      chart={<Meter ratio={reviews > 0 && open ? open / reviews : 0} fill="bg-current" />}
    />
  )
}

export async function RateTile({ scope }: { scope: DashboardScope }) {
  const [t, data] = await Promise.all([
    getTranslations('home.dashboard.kpi'),
    loadComplianceDashboard(scope.division),
  ])
  const approved = data
    ? data.grades.compliant + data.grades.partial + data.grades.noncompliant + data.grades.none
    : 0
  const rate = data?.averageRate ?? null
  const [whole, fraction] = formatRate(rate).split('.')
  return (
    <Link
      href={withDivision('/compliance', scope.division)}
      className="group relative flex h-full min-h-[8.5rem] flex-col gap-1 overflow-hidden rounded-xl border bg-surface p-3.5 shadow-card transition-colors hover:border-primary"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-st-accepted" />
      <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <span aria-hidden className="size-1.5 rounded-full bg-st-accepted" />
        {t('rate')}
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className="m-fade-up text-3xl leading-none font-black whitespace-nowrap text-brand tabular-nums">
          {whole}
          {fraction ? <span className="text-lg">.{fraction}</span> : null}
        </span>
        <RingGauge
          ratio={rate === null ? null : rate / 1000}
          label={`${t('rate')} ${formatRate(rate)}`}
          tone="text-st-accepted"
          className="-my-1 size-11 shrink-0"
        />
      </span>
      <span className="truncate text-[11px] text-muted">
        {data ? t('rateSub', { count: approved }) : t('unavailable')}
      </span>
      <span className="mt-auto pt-1.5">
        <Meter ratio={rate === null ? 0 : rate / 1000} fill="bg-st-accepted" />
      </span>
    </Link>
  )
}

export async function ActionsTile({ scope }: { scope: DashboardScope }) {
  const [t, data] = await Promise.all([
    getTranslations('home.dashboard.kpi'),
    loadComplianceDashboard(scope.division),
  ])
  const overdue = data?.overdueActions.length ?? null
  const expiring = data?.expiringExceptions.filter((e) => e.expiringSoon || !e.valid).length ?? 0
  return (
    <Tile
      index={4}
      href={withDivision('/compliance/assessments?overdueActions=true', scope.division)}
      label={t('actions')}
      value={overdue}
      accent="text-st-rejected"
      sub={t('actionsSub', { count: expiring })}
      chart={<Dots count={overdue ?? 0} label={t('actionsDots', { count: overdue ?? 0 })} />}
    />
  )
}

export async function SunsetTile({ scope }: { scope: DashboardScope }) {
  const [t, list] = await Promise.all([getTranslations('home.dashboard.kpi'), loadSunsets(scope.division)])
  const passed = list?.filter((e) => e.sunsetPassed).length ?? null
  const soon =
    list?.filter((e) => {
      if (e.sunsetPassed || !e.sunsetOn) return false
      return daysUntil(e.sunsetOn, scope.now) <= 60
    }).length ?? 0
  return (
    <Tile
      index={5}
      href={withDivision('/baselines/radar', scope.division)}
      label={t('sunset')}
      value={passed}
      accent="text-st-deprecated"
      sub={t('sunsetSub', { count: soon })}
      chart={<Dots count={passed ?? 0} label={t('sunsetDots', { passed: passed ?? 0, soon })} />}
    />
  )
}
