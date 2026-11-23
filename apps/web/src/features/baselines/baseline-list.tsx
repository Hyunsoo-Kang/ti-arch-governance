'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Pagination } from '@/shared/ui/pagination'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { FilterSelect } from '@/shared/ui/filter-select'

type Page = Schemas['BaselinePageDto']
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { AREAS, type BaselineFilters, type ScopeCode, STATUSES } from './baseline-filters'

function urlOf(filters: BaselineFilters): string {
  const search = new URLSearchParams()
  if (filters.area !== 'all') search.set('area', filters.area)
  if (filters.status !== 'all') search.set('status', filters.status)
  if (filters.division !== 'all') search.set('division', filters.division)
  if (filters.termId) search.set('termId', filters.termId)
  if (filters.q) search.set('q', filters.q)
  if (filters.includeDeprecated) search.set('includeDeprecated', 'true')
  if (filters.page > 1) search.set('page', String(filters.page))
  const query = search.toString()
  return query ? `/baselines?${query}` : '/baselines'
}

export function BaselineList({
  initial,
  divisions,
}: {
  initial: BaselineFilters
  divisions: { code: ScopeCode; name: string }[]
}) {
  const t = useTranslations('baselines.list')
  const ts = useTranslations('status')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<BaselineFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const divisionName = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const terms = useQuery({
    queryKey: ['terms', 'tech_category'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } })),
  })
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'baselines')
  const pageSize = limit ?? 10
  const page = useQuery({
    queryKey: ['baselines', filters, pageSize],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> =>
      unwrap(
        api.GET('/api/v1/baselines', {
          params: {
            query: {
              ...(filters.area !== 'all' ? { area: filters.area } : {}),
              ...(filters.status !== 'all' ? { status: filters.status } : {}),
              ...(filters.division !== 'all' ? { division: filters.division } : {}),
              ...(filters.termId ? { termId: [filters.termId] } : {}),
              ...(filters.q ? { q: filters.q } : {}),
              ...(filters.includeDeprecated ? { includeDeprecated: true } : {}),
              page: filters.page,
              limit: pageSize,
            },
          },
        }),
      ),
  })
  // 처음 불러올 때와 페이지·필터를 바꿔 다시 불러올 때 표 전체 행을 스켈레톤으로 그린다.
  // 화면 크기로 행 수만 바뀌어 다시 불러올 때는 기존 행을 그대로 둬 깜빡이지 않게 한다.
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

      <div ref={boxRef} className="overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1">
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
                    href={`/baselines/${item.code}`}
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
                  {item.scope.kind === 'common'
                    ? t('common')
                    : (item.scope.codes ?? []).map((c) => divisionName[c] ?? c).join(', ')}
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
                  {formatRelative(item.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : page.error ? (
          // 오류는 표 상자 안에 둔다: 표 위에 생겼다 없어지면 표 높이·행 수가 바뀌며 다시 불러온다
          <div className="px-4 py-6">
            <Alert tone="error">{problem(page.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : null}
      </div>
      {/* 자리를 항상 잡아 둔다: 이 줄이 생겼다 없어지면 표 높이가 바뀌어 행 수를 다시 계산하며 깜빡인다 */}
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        {total > 0 ? (
          <>
            <p className="text-[13px] text-muted tabular-nums">{t('range', { from, to, total })}</p>
            <Pagination
              page={shownPage}
              pageCount={pageCount}
              onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
            />
          </>
        ) : null}
      </div>
    </div>
  )
}
