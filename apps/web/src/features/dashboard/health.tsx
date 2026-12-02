import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { FlapText } from '@/shared/ui/flap'
import { Skeleton } from '@/shared/ui/skeleton'
import { type Segment, StackedBar } from './charts'
import { CountUp } from './count-up'
import {
  ADR_STATUSES,
  type AreaCounts,
  CMP_STAGES,
  loadComplianceDashboard,
  loadHealth,
  PRN_STATUSES,
  REV_STATUSES,
} from './load'
import { WidgetError } from './panel'
import { type DashboardScope, withDivision } from './scope'

/** 상태 → 채우기 색(배지·현황판과 같은 상태 색) */
export const STATUS_FILL: Record<string, string> = {
  proposal: 'bg-st-waiver',
  draft: 'bg-st-draft',
  self_submitted: 'bg-st-needs',
  in_review: 'bg-st-review',
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  superseded: 'bg-st-superseded',
}

interface AreaRow {
  code: 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'
  key: string
  href: string
  /** 목록 주소의 상태 필터 이름(평가 목록은 stage) */
  param: string
  statuses: readonly string[]
  counts: AreaCounts | null
}

/**
 * 거버넌스 영역 상태판: 영역마다 상태 분포 띠, 상태별 건수(목록 필터 링크), 전체 수.
 * 영역 코드는 출발 안내판처럼 글자판이 넘어가며 선다.
 */
export async function HealthBoard({ scope }: { scope: DashboardScope }) {
  const [t, tl, health, cmp] = await Promise.all([
    getTranslations('home.dashboard'),
    getTranslations('landing.areas'),
    loadHealth(scope.division),
    loadComplianceDashboard(scope.division),
  ])
  if (!health) return <WidgetError message={t('error')} />

  const rows: AreaRow[] = [
    {
      code: 'PRN',
      key: 'principles',
      href: '/principles',
      param: 'status',
      statuses: PRN_STATUSES,
      counts: health.PRN,
    },
    {
      code: 'BSL',
      key: 'baseline',
      href: '/baselines',
      param: 'status',
      statuses: PRN_STATUSES,
      counts: health.BSL,
    },
    { code: 'ADR', key: 'adr', href: '/adrs', param: 'status', statuses: ADR_STATUSES, counts: health.ADR },
    {
      code: 'REV',
      key: 'review',
      href: '/reviews',
      param: 'status',
      statuses: REV_STATUSES,
      counts: health.REV,
    },
    {
      code: 'CMP',
      key: 'compliance',
      href: '/compliance/assessments',
      param: 'stage',
      statuses: CMP_STAGES,
      counts: cmp ? Object.fromEntries(CMP_STAGES.map((s) => [s, cmp.progress[s] ?? 0])) : null,
    },
  ]

  return (
    <ul className="flex flex-1 flex-col divide-y">
      {rows.map((row, i) => {
        const counts = row.counts ?? {}
        const total = row.statuses.reduce((n, s) => n + (counts[s] ?? 0), 0)
        const segments: Segment[] = row.statuses.map((s) => ({
          key: s,
          value: counts[s] ?? 0,
          fill: STATUS_FILL[s] ?? STATUS_FILL['draft'] ?? '',
          label: t(`status.${s}`),
        }))
        const name = tl(row.key)
        return (
          <li
            key={row.code}
            className="grid flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
          >
            <span className="self-start pt-0.5">
              <FlapText text={row.code} size="sm" delay={300 + i * 140} />
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <Link
                href={withDivision(row.href, scope.division)}
                className="w-fit text-sm font-black text-foreground hover:text-link hover:underline"
              >
                {name}
              </Link>
              {row.counts ? (
                <>
                  <StackedBar
                    segments={segments}
                    delay={200 + i * 120}
                    label={t('health.bar', {
                      area: name,
                      parts: segments.map((s) => `${s.label} ${s.value}`).join(', '),
                    })}
                  />
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    {segments.map((s) => (
                      <li key={s.key}>
                        <Link
                          href={withDivision(`${row.href}?${row.param}=${s.key}`, scope.division)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-surface-2',
                            s.value === 0 ? 'text-muted' : 'text-foreground',
                          )}
                        >
                          <span aria-hidden className={cn('size-2 rounded-sm', s.fill)} />
                          {s.label}
                          <span className="font-mono font-bold tabular-nums">{s.value}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-xs text-muted">{t('error')}</p>
              )}
            </div>
            <div className="flex flex-col items-end self-start">
              <span className="text-2xl leading-none font-black text-brand">
                <CountUp value={total} />
              </span>
              <span className="mt-1 text-[11px] text-muted">{t('health.total')}</span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function HealthSkeleton() {
  return (
    <ul aria-hidden className="divide-y">
      {[0, 1, 2, 3, 4].map((i) => (
        <li key={i} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
          <Skeleton className="h-7 w-[78px] rounded-md" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-[110px]" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-[220px] opacity-60" />
          </span>
          <Skeleton className="h-6 w-[36px]" />
        </li>
      ))}
    </ul>
  )
}
