'use client'

import { ClientFilter } from '@/shared/clients/client-filter'
import { useScopeNames } from '@/shared/clients/queries'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { hasFilters } from '@/shared/lib/list-filters'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { formatRelative } from '@/shared/lib/datetime'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { QueryError } from '@/shared/ui/query-error'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ListFooter } from '@/shared/ui/list-footer'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { FilterSelect } from '@/shared/ui/filter-select'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { routes } from '@/shared/lib/routes'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { AREAS, type BaselineFilters, filtersFrom, type ScopeCode, STATUSES, urlOf } from './baseline-filters'
import { baselineQueries } from './queries'

const DEFAULT_FILTERS = filtersFrom({})

export function BaselineList({
  initial,
  divisions,
}: {
  initial: BaselineFilters
  divisions: { code: ScopeCode; name: string }[]
}) {
  const t = useTranslations('baselines.list')
  const tTime = useTranslations('common.time')
  const te = useTranslations('emptyState')
  const ts = useTranslations('status')
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<BaselineFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const filtered = hasFilters(filters, DEFAULT_FILTERS)
  const divisionName = useScopeNames(Object.fromEntries(divisions.map((d) => [d.code, d.name])))

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const terms = useQuery(sharedQueries.termsByScheme('tech_category'))
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'baselines')
  const pageSize = limit ?? 10
  const page = useQuery({
    ...baselineQueries.list(filters, pageSize),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
  })
  // 화면 크기로 행 수만 바뀌어 다시 불러올 때는 기존 행을 그대로 둬 깜빡이지 않게 한다
  const shownFor = useRef(filters)
  if (page.data && !page.isPlaceholderData) shownFor.current = filters
  const loading =
    !page.isError &&
    (limit === null || page.isPending || (page.isPlaceholderData && shownFor.current !== filters))
  const items = loading ? [] : (page.data?.items ?? [])
  const total = page.data?.total ?? 0
  const pageCount = page.data ? Math.max(1, Math.ceil(total / page.data.limit)) : 1
  const shownPage = page.data?.page ?? filters.page
  const from = total > 0 ? (shownPage - 1) * pageSize + 1 : 0
  const to = Math.min(total, shownPage * pageSize)

  const areaOptions = AREAS.map((v) => ({ value: v, label: v === 'all' ? t('all') : v }))
  const statusOptions = STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : ts(v) }))
  const divisionOptions = [
    { value: 'all' as const, label: t('all') },
    ...divisions.map((d) => ({ value: d.code, label: d.name })),
  ]
  const termOptions = [
    { value: 'all', label: t('all') },
    ...(terms.data ?? [])
      .filter((term) => term.parentId === null)
      .map((term) => ({ value: term.id, label: term.label })),
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-72"
          onSubmit={(event) => {
            event.preventDefault()
            set({ q: draft.trim() })
          }}
        >
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            size="sm"
            maxLength={100}
            value={draft}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
        <FilterSelect
          label={t('area')}
          value={filters.area}
          options={areaOptions}
          onChange={(area) => set({ area })}
        />
        <FilterSelect
          label={t('status')}
          value={filters.status}
          options={statusOptions}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label={t('division')}
          value={filters.division}
          options={divisionOptions}
          onChange={(division) => set({ division })}
        />
        <ClientFilter
          value={filters.clientId}
          division={filters.division}
          onChange={(clientId) => set({ clientId })}
        />
        <FilterSelect
          label={t('terms')}
          value={filters.termId ?? 'all'}
          options={termOptions}
          onChange={(termId) => set({ termId: termId === 'all' ? null : termId })}
        />
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={filters.includeDeprecated}
            onChange={(event) => set({ includeDeprecated: event.target.checked })}
          />
          {t('includeDeprecated')}
        </label>
      </div>

      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1"
      >
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="hidden w-32 px-4 py-2.5 font-medium sm:table-cell">
                {t('col.code')}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.name')}
              </th>
              <th scope="col" className="hidden w-40 px-4 py-2.5 font-medium md:table-cell">
                {t('col.scope')}
              </th>
              <th scope="col" className="hidden w-20 px-4 py-2.5 text-right font-medium md:table-cell">
                {t('col.items')}
              </th>
              <th scope="col" className="w-28 px-4 py-2.5 font-medium sm:w-36">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-28 px-4 py-2.5 text-right font-medium lg:table-cell">
                {t('col.updated')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                columns={[
                  { kind: 'code', className: 'hidden sm:table-cell' },
                  'name',
                  { kind: 'text', className: 'hidden md:table-cell' },
                  { kind: 'num', className: 'hidden md:table-cell' },
                  'badge',
                  { kind: 'date', className: 'hidden lg:table-cell' },
                ]}
                rowStyle={rowStyle}
              />
            ) : null}
            {items.map((item) => (
              <tr
                key={item.code}
                className="relative h-14 transition-colors hover:bg-surface"
                style={rowStyle}
              >
                <td className="hidden px-4 py-3 font-mono text-xs text-muted sm:table-cell">{item.code}</td>
                <td className="px-4 py-2">
                  <Link
                    href={routes.baselines.detail(item.code)}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {item.name}
                  </Link>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted sm:hidden">{item.code}</span>
                  {item.terms.length > 0 || item.hasOpenDraft ? (
                    <span className="mt-0.5 hidden truncate text-xs text-muted sm:block">
                      {[item.hasOpenDraft ? t('revising') : null, ...item.terms.map((term) => term.label)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  ) : null}
                </td>
                <td className="hidden truncate px-4 py-3 text-muted md:table-cell">
                  {scopeLabelOf(item.scope, divisionName, t('common'), ', ')}
                </td>
                <td className="hidden px-4 py-3 text-right text-muted tabular-nums md:table-cell">
                  {item.itemCount}
                </td>
                <td className="px-4 py-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.status} />
                    {item.needsReview ? <NeedsReviewBadge /> : null}
                  </span>
                </td>
                <td className="hidden px-4 py-3 text-right text-xs text-muted tabular-nums lg:table-cell">
                  {formatRelative(item.updatedAt, tTime)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : page.isError ? (
          // 오류는 표 상자 안에 둔다: 표 위에 생겼다 없어지면 표 높이·행 수가 바뀌며 다시 불러온다
          <QueryError query={page} className="px-4 py-6" />
        ) : items.length === 0 ? (
          <EmptyState
            variant={filtered ? 'filtered' : 'empty'}
            title={t('empty')}
            hint={filtered ? te('filteredHint') : undefined}
            action={
              filtered ? (
                <ClearFiltersButton
                  onClick={() => {
                    setDraft('')
                    setFilters(DEFAULT_FILTERS)
                  }}
                />
              ) : undefined
            }
          />
        ) : null}
      </div>
      <ListFooter
        total={page.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('range', { from, to })}
        page={shownPage}
        pageCount={pageCount}
        onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
      />
    </div>
  )
}
