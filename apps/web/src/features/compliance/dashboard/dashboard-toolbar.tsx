'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { cn } from '@/shared/lib/cn'
import { DateRangePicker, type DayRange } from '@/shared/ui/date-picker/date-picker'
import { FilterSelect } from '@/shared/ui/filter-select'
import { routes } from '@/shared/lib/routes'

export interface DashboardScope {
  /** 'all' | 'adhoc' | 회차 id */
  campaignId: string
  division: string
  from: string
  to: string
}

function dashboardHref(scope: DashboardScope): string {
  const params = new URLSearchParams()
  if (scope.campaignId !== 'all') params.set('campaignId', scope.campaignId)
  if (scope.campaignId === 'adhoc') {
    if (scope.from) params.set('from', scope.from)
    if (scope.to) params.set('to', scope.to)
  }
  if (scope.division !== 'all') params.set('division', scope.division)
  const query = params.toString()
  return query ? `${routes.compliance.dashboard()}?${query}` : routes.compliance.dashboard()
}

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
        <AdhocRange
          label={`${t('from')} – ${t('to')}`}
          from={scope.from}
          to={scope.to}
          onChange={(range) => go({ from: range.start, to: range.end })}
        />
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

/** 수시 평가 기간. 주소(scope)는 이동이 끝나야 바뀌므로 고르는 동안의 값은 여기 쥐고 있는다 — 안 그러면 두 번째 클릭이 옛 값을 보고 시작일을 다시 잡는다 */
function AdhocRange({
  label,
  from,
  to,
  onChange,
}: {
  label: string
  from: string
  to: string
  onChange: (range: DayRange) => void
}) {
  const [range, setRange] = useState<DayRange>({ start: from, end: to })
  return (
    <div className="w-64 max-w-full">
      <DateRangePicker
        uiSize="sm"
        aria-label={label}
        value={range}
        onChange={(next) => {
          setRange(next)
          onChange(next)
        }}
      />
    </div>
  )
}
