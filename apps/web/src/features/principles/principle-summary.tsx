'use client'

import { keepPreviousData, useQueries } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { AREA_STYLE } from './principle-marks'
import { AREAS, type PrincipleFilters, STATUSES } from './principle-filters'
import type { Area as AreaCode } from '@/shared/lib/areas'

type AreaValue = (typeof AREAS)[number]
type StatusValue = (typeof STATUSES)[number]
const AREA_LIST = AREAS.filter((a): a is AreaCode => a !== 'all')
const STATUS_LIST = STATUSES.filter((s): s is Exclude<StatusValue, 'all'> => s !== 'all')
const STATUS_FILL: Record<Exclude<StatusValue, 'all'>, string> = {
  approved: 'bg-st-accepted',
  in_review: 'bg-st-review',
  draft: 'bg-st-draft',
  rejected: 'bg-st-rejected',
}

interface Segment<V extends string> {
  value: V
  label: string
  name: string
  fill: string
  count: number | null
}

/** 조건 하나만 빼고 나머지 필터를 그대로 둔 채 개수만 센다(limit=1 → total) */
function useCounts(filters: PrincipleFilters) {
  const base = {
    ...(filters.division !== 'all' ? { division: filters.division } : {}),
    ...(filters.termId ? { termId: [filters.termId] } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.includeDeprecated ? { includeDeprecated: true } : {}),
    limit: 1,
  }
  const count = (query: typeof base & { area?: AreaCode; status?: Exclude<StatusValue, 'all'> }) => ({
    queryKey: ['principles', 'count', query],
    placeholderData: keepPreviousData,
    queryFn: async () => (await unwrap(api.GET('/api/v1/principles', { params: { query } }))).total,
  })
  const status = filters.status !== 'all' ? { status: filters.status } : {}
  const area = filters.area !== 'all' ? { area: filters.area } : {}
  const areas = useQueries({ queries: AREA_LIST.map((a) => count({ ...base, ...status, area: a })) })
  const statuses = useQueries({ queries: STATUS_LIST.map((s) => count({ ...base, ...area, status: s })) })
  return {
    area: Object.fromEntries(AREA_LIST.map((a, i) => [a, areas[i]?.data ?? null])) as Record<
      AreaCode,
      number | null
    >,
    status: Object.fromEntries(STATUS_LIST.map((s, i) => [s, statuses[i]?.data ?? null])) as Record<
      Exclude<StatusValue, 'all'>,
      number | null
    >,
  }
}

/** 목록 위 요약 띠: 영역별·상태별 개수 계기. 항목을 누르면 그 조건으로 거른다(다시 누르면 해제) */
export function PrincipleSummary({
  filters,
  onArea,
  onStatus,
}: {
  filters: PrincipleFilters
  onArea: (area: AreaValue) => void
  onStatus: (status: StatusValue) => void
}) {
  const t = useTranslations('principles.list.summary')
  const ta = useTranslations('principles.catalog.area')
  const ts = useTranslations('status')
  const counts = useCounts(filters)
  return (
    <section
      aria-label={t('label')}
      className="grid gap-x-10 gap-y-3 rounded-2xl bg-surface px-4 py-3 sm:grid-cols-2 sm:px-5"
    >
      <Meter
        title={t('area')}
        selected={filters.area}
        onPick={(v) => onArea(v === filters.area ? 'all' : v)}
        segments={AREA_LIST.map((a) => ({
          value: a,
          label: a,
          name: ta(a),
          fill: AREA_STYLE[a].fill,
          count: counts.area[a],
        }))}
      />
      <Meter
        title={t('status')}
        selected={filters.status}
        onPick={(v) => onStatus(v === filters.status ? 'all' : v)}
        segments={STATUS_LIST.map((s) => ({
          value: s,
          label: ts(s),
          name: ts(s),
          fill: STATUS_FILL[s],
          count: counts.status[s],
        }))}
      />
    </section>
  )
}

function Meter<V extends string>({
  title,
  segments,
  selected,
  onPick,
}: {
  title: string
  segments: Segment<V>[]
  selected: V | 'all'
  onPick: (value: V) => void
}) {
  const t = useTranslations('principles.list.summary')
  const id = useId()
  const ready = segments.every((s) => s.count !== null)
  const total = segments.reduce((sum, s) => sum + (s.count ?? 0), 0)
  return (
    <div role="group" aria-labelledby={id} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span id={id} className="text-xs font-semibold text-muted">
          {title}
          <span className="ml-1.5 font-normal tabular-nums">{ready ? t('total', { count: total }) : ''}</span>
          <span className="sr-only"> · {t('hint')}</span>
        </span>
        <div className="-mr-1.5 flex flex-wrap gap-0.5">
          {segments.map((s) => {
            const on = selected === s.value
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={on}
                title={s.name}
                onClick={() => onPick(s.value)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-xs transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none motion-reduce:transition-none',
                  on
                    ? 'bg-background font-semibold text-foreground shadow-sm ring-1 ring-border'
                    : 'text-muted hover:bg-background/70 hover:text-foreground',
                )}
              >
                <span aria-hidden className={cn('size-2 rounded-full', s.fill)} />
                <span>{s.label}</span>
                {s.name !== s.label ? <span className="sr-only">{s.name}</span> : null}
                <span className="font-mono font-semibold text-foreground tabular-nums">{s.count ?? '–'}</span>
                <span className="sr-only">{t('unit')}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div aria-hidden className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-surface-2">
        {segments.map((s) =>
          s.count ? (
            <span
              key={s.value}
              className={cn(
                'h-full rounded-full transition-[flex-grow,opacity] duration-500 ease-out motion-reduce:transition-none',
                s.fill,
                selected !== 'all' && selected !== s.value && 'opacity-25',
              )}
              style={{ flexGrow: s.count, flexBasis: 0 }}
            />
          ) : null,
        )}
      </div>
    </div>
  )
}
