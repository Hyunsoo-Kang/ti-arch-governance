import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { formatRate } from '@/shared/lib/format-rate'
import { Skeleton } from '@/shared/ui/skeleton'
import { Meter, StackedBar } from './charts'
import { loadComplianceDashboard } from './load'
import { EmptyNote, WidgetError } from './panel'
import { RingGauge } from './ring-gauge'
import { type DashboardScope, withDivision } from './scope'

const GRADES = ['compliant', 'partial', 'noncompliant', 'none'] as const
const GRADE_FILL: Record<(typeof GRADES)[number], string> = {
  compliant: 'bg-st-accepted',
  partial: 'bg-st-needs',
  noncompliant: 'bg-st-rejected',
  none: 'bg-st-superseded/50',
}

/**
 * 컴플라이언스 요약: 평균 준수율 고리, 등급 분포 띠(등급별 목록 링크), 미준수가 많은 근거 상위 3.
 * 숫자는 모두 볼 수 있는 평가만 센다(서버 집계).
 */
export async function CompliancePanel({ scope }: { scope: DashboardScope }) {
  const [t, tg, data] = await Promise.all([
    getTranslations('home.dashboard.compliance'),
    getTranslations('compliance.views.grade'),
    loadComplianceDashboard(scope.division),
  ])
  if (!data) return <WidgetError message={t('error')} />
  if (data.total === 0) return <EmptyNote>{t('empty')}</EmptyNote>

  const list = (query: string) => withDivision(`/compliance/assessments?${query}`, scope.division)
  const segments = GRADES.map((g) => ({ key: g, value: data.grades[g], fill: GRADE_FILL[g], label: tg(g) }))
  const graded = segments.reduce((n, s) => n + s.value, 0)
  const top = data.topGrounds.slice(0, 3)
  const topMax = Math.max(1, ...top.map((g) => g.count))
  const rate = data.averageRate

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <RingGauge
          ratio={rate === null ? null : rate / 1000}
          label={`${t('rate')} ${formatRate(rate)}`}
          tone="text-st-accepted"
          className="size-28 shrink-0"
        >
          <span className="flex flex-col items-center">
            <span className="text-xl leading-none font-black text-brand tabular-nums">
              {formatRate(rate)}
            </span>
            <span className="mt-1 text-[10px] font-bold tracking-[0.2em] text-muted">AVG</span>
          </span>
        </RingGauge>
        <dl className="grid flex-1 grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div>
            <dt className="text-muted">{t('total')}</dt>
            <dd className="text-lg font-black text-brand tabular-nums">{data.total}</dd>
          </div>
          <div>
            <dt className="text-muted">{t('graded')}</dt>
            <dd className="text-lg font-black text-brand tabular-nums">{graded}</dd>
          </div>
          <div>
            <dt className="text-muted">{t('inReview')}</dt>
            <dd className="text-lg font-black text-brand tabular-nums">
              {(data.progress['in_review'] ?? 0) + (data.progress['self_submitted'] ?? 0)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{t('incomplete')}</dt>
            <dd
              className={cn(
                'text-lg font-black tabular-nums',
                data.incompleteAtClose > 0 ? 'text-st-rejected' : 'text-brand',
              )}
            >
              {data.incompleteAtClose}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[11px] font-black tracking-[0.18em] text-muted">{t('grades')}</h3>
        <StackedBar
          segments={segments}
          delay={300}
          label={t('gradesLabel', { parts: segments.map((s) => `${s.label} ${s.value}`).join(', ') })}
        />
        <ul className="grid grid-cols-2 gap-1 text-xs">
          {segments.map((s) => (
            <li key={s.key}>
              <Link
                href={list(`grade=${s.key}`)}
                className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-surface-2"
              >
                <span aria-hidden className={cn('size-2 rounded-sm', s.fill)} />
                <span className="truncate">{s.label}</span>
                <span className="ml-auto font-mono font-bold tabular-nums">{s.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[11px] font-black tracking-[0.18em] text-muted">{t('top')}</h3>
        {top.length === 0 ? (
          <p className="text-xs text-muted">{t('topEmpty')}</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {top.map((g, i) => (
              <li key={`${g.code}-${g.itemNo ?? ''}`}>
                <Link
                  href={list(
                    `groundCode=${encodeURIComponent(g.code)}${g.itemNo === null ? '' : `&groundItemNo=${g.itemNo}`}`,
                  )}
                  className="flex flex-col gap-1 rounded px-1.5 py-1 hover:bg-surface-2"
                >
                  <span className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[11px] font-bold text-muted">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold">{g.label}</span>
                    <span className="truncate">{g.title}</span>
                    <span className="ml-auto font-mono font-bold text-st-rejected tabular-nums">
                      {g.count}
                    </span>
                  </span>
                  <Meter ratio={g.count / topMax} fill="bg-st-rejected" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

export function ComplianceSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Skeleton className="size-28 shrink-0" />
        <div className="grid flex-1 grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-2.5 w-[48px] opacity-60" />
              <Skeleton className="h-4 w-[28px]" />
            </span>
          ))}
        </div>
      </div>
      <Skeleton className="h-2.5 w-full" />
      <Skeleton className="h-16 w-full rounded-lg opacity-60" />
    </div>
  )
}
