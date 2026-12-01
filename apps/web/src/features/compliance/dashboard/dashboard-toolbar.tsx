'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useTransition } from 'react'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'

export interface DashboardScope {
  /** 'all' | 'adhoc' | 회차 id */
  campaignId: string
  division: string
  from: string
  to: string
}

export function dashboardHref(scope: DashboardScope): string {
  const params = new URLSearchParams()
  if (scope.campaignId !== 'all') params.set('campaignId', scope.campaignId)
  if (scope.campaignId === 'adhoc') {
    if (scope.from) params.set('from', scope.from)
    if (scope.to) params.set('to', scope.to)
  }
  if (scope.division !== 'all') params.set('division', scope.division)
  const query = params.toString()
  return query ? `/compliance?${query}` : '/compliance'
}

const dateInput =
  'h-9 rounded-full border bg-background px-3.5 text-[13px] tabular-nums focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

/** 현황판 한 줄 툴바(FR-043): 회차(또는 수시 평가 기간)와 부문. 고르면 주소가 바뀌고 서버가 다시 집계한다 */
export function DashboardToolbar({
  scope,
  campaigns,
  divisions,
}: {
  scope: DashboardScope
  campaigns: { id: string; name: string }[]
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('compliance.views.dashboard')
  const router = useRouter()
  const [pending, start] = useTransition()
  const go = (patch: Partial<DashboardScope>) =>
    start(() => router.replace(dashboardHref({ ...scope, ...patch }), { scroll: false }))

  return (
    <div
      className={cn('flex flex-wrap items-center gap-2 transition-opacity', pending && 'opacity-60')}
      aria-busy={pending}
    >
      <FilterSelect
        label={t('campaign')}
        value={scope.campaignId}
        options={[
          { value: 'all', label: t('allCampaigns') },
          ...campaigns.map((c) => ({ value: c.id, label: c.name })),
          { value: 'adhoc', label: t('adhoc') },
        ]}
        onChange={(campaignId) => go({ campaignId, from: '', to: '' })}
      />
      {scope.campaignId === 'adhoc' ? (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
          <label className="sr-only" htmlFor="cmp-dash-from">
            {t('from')}
          </label>
          <input
            id="cmp-dash-from"
            type="date"
            className={dateInput}
            value={scope.from}
            max={scope.to || undefined}
            onChange={(event) => go({ from: event.target.value })}
          />
          <span aria-hidden>–</span>
          <label className="sr-only" htmlFor="cmp-dash-to">
            {t('to')}
          </label>
          <input
            id="cmp-dash-to"
            type="date"
            className={dateInput}
            value={scope.to}
            min={scope.from || undefined}
            onChange={(event) => go({ to: event.target.value })}
          />
        </span>
      ) : null}
      <FilterSelect
        label={t('division')}
        value={scope.division}
        options={[
          { value: 'all', label: t('allDivisions') },
          ...divisions.map((d) => ({ value: d.code, label: d.name })),
        ]}
        onChange={(division) => go({ division })}
      />
    </div>
  )
}
