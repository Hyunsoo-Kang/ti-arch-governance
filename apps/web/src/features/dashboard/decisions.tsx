import { Archive, CheckCircle2, GitBranch } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { CSSProperties } from 'react'
import { formatRelative } from '@/shared/lib/datetime'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { Sparkline } from './charts'
import { loadDecisionLog } from './load'
import { EmptyNote, WidgetError } from './panel'
import type { DashboardScope } from './scope'
import { kstDay } from '@/shared/lib/datetime'

const WEEKS = 12
const SHOWN = 5

const KIND = {
  approved: { icon: CheckCircle2, tone: 'text-st-accepted', ring: 'bg-st-accepted/14' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded', ring: 'bg-st-superseded/14' },
  deprecated: { icon: Archive, tone: 'text-st-deprecated', ring: 'bg-st-deprecated/14' },
} as const

/**
 * 결정 기록: 승인·대체·폐기된 ADR의 최근 변화와 12주 추이(최근 바뀐 때 기준).
 */
export async function DecisionFeed({ scope }: { scope: DashboardScope }) {
  const { now } = scope
  const [t, log] = await Promise.all([
    getTranslations('home.dashboard.decisions'),
    loadDecisionLog(scope.division),
  ])
  if (!log) return <WidgetError message={t('error')} />
  if (log.length === 0) return <EmptyNote>{t('empty')}</EmptyNote>

  const today = kstDay(now)
  const weekly = Array.from({ length: WEEKS }, () => 0)
  for (const e of log) {
    const ago = Math.floor((today - kstDay(new Date(e.at).getTime())) / 7)
    if (ago >= 0 && ago < WEEKS) weekly[WEEKS - 1 - ago] = (weekly[WEEKS - 1 - ago] ?? 0) + 1
  }
  const recent = weekly.reduce((n, v) => n + v, 0)
  const nowDate = new Date(now)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4 rounded-lg bg-st-review/6 px-3 py-2.5 text-st-review">
        <span className="flex shrink-0 flex-col">
          <span className="text-[11px] font-bold text-muted">{t('trendTitle')}</span>
          <span className="flex items-baseline gap-1.5">
            <span className="text-2xl leading-tight font-black text-brand tabular-nums">{recent}</span>
            <span className="text-[11px] text-muted">{t('trendSub', { weeks: WEEKS })}</span>
          </span>
        </span>
        <Sparkline
          values={weekly}
          label={t('trend', { weeks: WEEKS, values: weekly.join(', ') })}
          className="h-12 min-w-0 flex-1"
          delay={300}
        />
      </div>
      <ol className="relative flex flex-col">
        <span aria-hidden className="absolute top-2 bottom-2 left-[13px] w-px bg-border" />
        {log.slice(0, SHOWN).map((e, i) => {
          const { icon: Icon, tone, ring } = KIND[e.kind]
          return (
            <li
              key={`${e.code}-${e.at}-${e.kind}`}
              className="m-fade-up relative"
              style={{ '--d': `${i * 60}ms` } as CSSProperties}
            >
              <Link
                href={`/adrs/${e.code}`}
                className="group flex items-start gap-3 rounded-md py-1.5 pr-2 hover:bg-surface-2"
              >
                <span
                  className={cn('relative grid size-7 shrink-0 place-items-center rounded-full', ring, tone)}
                >
                  <Icon aria-hidden className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[11px]">
                    <span className={cn('font-black', tone)}>{t(`kinds.${e.kind}`)}</span>
                    <span className="font-mono font-bold text-muted">{e.code}</span>
                    <span className="ml-auto shrink-0 text-muted">{formatRelative(e.at, nowDate)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-sm font-bold group-hover:text-link">
                    {e.title}
                  </span>
                  {e.decision ? (
                    <span className="block truncate text-[11px] text-muted">
                      {t('chosen', { name: e.decision })}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function DecisionSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <Skeleton className="h-16 w-full rounded-lg opacity-60" />
      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex items-start gap-3">
            <Skeleton className="size-7 shrink-0" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-2.5 w-[120px] opacity-60" />
              <Skeleton className={i % 2 ? 'h-3 w-[180px]' : 'h-3 w-[240px]'} />
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}
