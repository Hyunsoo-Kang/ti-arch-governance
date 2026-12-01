'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search, ShieldAlert, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ProjectFilter } from '@/shared/ui/project-filter'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ListFooter } from '@/shared/ui/list-footer'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { type AdrFilters, AREAS, type ScopeCode, STATUSES, urlOf } from './adr-filters'
import { AdrStatusBadge } from './adr-status-badge'

type Page = Schemas['AdrPageDto']

/** ADR 목록(004 FR-017): 상태·영역·부문·시스템·기술 필터, 검색, 화면 높이에 맞춘 페이지 */
export function AdrList({
  initial,
  divisions,
}: {
  initial: AdrFilters
  divisions: { code: ScopeCode; name: string }[]
}) {
  const t = useTranslations('adrs.list')
  const tst = useTranslations('adrs.status')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<AdrFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const divisionName = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'adrs')
  const pageSize = limit ?? 10
  const page = useQuery({
    queryKey: ['adrs', filters, pageSize],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> =>
      unwrap(
        api.GET('/api/v1/adrs', {
          params: {
            query: {
              ...(filters.status !== 'all' ? { status: filters.status } : {}),
              ...(filters.area !== 'all' ? { area: filters.area } : {}),
              ...(filters.division !== 'all' ? { division: filters.division } : {}),
              ...(filters.technology ? { technologyId: filters.technology.id } : {}),
              ...(filters.system ? { systemId: filters.system.id } : {}),
              ...(filters.q ? { q: filters.q } : {}),
              ...(filters.includeRetired ? { includeRetired: true } : {}),
              ...(filters.project !== 'all' ? { project: filters.project } : {}),
              page: filters.page,
              limit: pageSize,
            },
          },
        }),
      ),
  })
  // 처음 불러올 때와 페이지·필터를 바꿀 때 표 전체 행을 스켈레톤으로(docs/guides/loading-states.md)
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

  const statusOptions = STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : tst(v) }))
  const areaOptions = AREAS.map((v) => ({ value: v, label: v === 'all' ? t('all') : v }))
  const divisionOptions = [
    { value: 'all' as const, label: t('all') },
    ...divisions.map((d) => ({ value: d.code, label: d.name })),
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
          label={t('status')}
          value={filters.status}
          options={statusOptions}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label={t('area')}
          value={filters.area}
          options={areaOptions}
          onChange={(area) => set({ area })}
        />
        <FilterSelect
          label={t('division')}
          value={filters.division}
          options={divisionOptions}
          onChange={(division) => set({ division })}
        />
        <ProjectFilter value={filters.project} onChange={(project) => set({ project })} />
        {filters.technology ? (
          <FilterChip
            label={`${t('technology')} · ${filters.technology.name}`}
            onClear={() => set({ technology: null })}
            clearLabel={t('clear', { name: filters.technology.name })}
          />
        ) : null}
        {filters.system ? (
          <FilterChip
            label={`${t('system')} · ${filters.system.name}`}
            onClear={() => set({ system: null })}
            clearLabel={t('clear', { name: filters.system.name })}
          />
        ) : null}
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={filters.includeRetired}
            onChange={(event) => set({ includeRetired: event.target.checked })}
          />
          {t('includeRetired')}
        </label>
      </div>

      <div ref={boxRef} className="overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1">
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="hidden w-28 px-4 py-2.5 font-medium sm:table-cell">
                {t('col.code')}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.title')}
              </th>
              <th scope="col" className="hidden w-[22%] px-4 py-2.5 font-medium xl:table-cell">
                {t('col.decision')}
              </th>
              <th scope="col" className="hidden w-44 px-4 py-2.5 font-medium md:table-cell">
                {t('col.systems')}
              </th>
              <th scope="col" className="w-28 px-4 py-2.5 font-medium sm:w-40">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-24 px-4 py-2.5 text-right font-medium lg:table-cell">
                {t('col.updated')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  { kind: 'code', className: 'hidden sm:table-cell', widths: ['w-[72px]'] },
                  'title',
                  {
                    kind: 'text',
                    className: 'hidden xl:table-cell',
                    widths: ['w-[96px]', 'w-[128px]', 'w-[80px]'],
                  },
                  {
                    kind: 'text',
                    className: 'hidden md:table-cell',
                    widths: ['w-[88px]', 'w-[112px]', 'w-[64px]'],
                  },
                  'badge',
                  { kind: 'date', className: 'hidden lg:table-cell' },
                ]}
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
                    href={`/adrs/${item.code}`}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {item.title}
                  </Link>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    <span className="font-mono sm:hidden">{item.code} · </span>
                    {item.architectArea} ·{' '}
                    {item.scope.kind === 'common'
                      ? t('common')
                      : (item.scope.codes ?? []).map((c) => divisionName[c] ?? c).join(', ')}
                    {item.project ? ` · ${item.project.name}` : ''}
                    {item.technologies.length > 0
                      ? ` · ${item.technologies.map((x) => x.name).join(', ')}`
                      : ''}
                  </span>
                </td>
                <td className="hidden truncate px-4 py-3 text-muted xl:table-cell">{item.decision ?? '—'}</td>
                <td className="hidden truncate px-4 py-3 text-muted md:table-cell">
                  {item.systems.map((s) => s.name).join(', ') || '—'}
                </td>
                <td className="px-4 py-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <AdrStatusBadge status={item.status} supersededBy={item.supersededBy} />
                    {item.hasException ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-st-needs">
                        <ShieldAlert aria-hidden className="size-3.5" />
                        {t('exception')}
                      </span>
                    ) : null}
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

function FilterChip({
  label,
  clearLabel,
  onClear,
}: {
  label: string
  clearLabel: string
  onClear: () => void
}) {
  return (
    <span className="inline-flex h-9 items-center gap-1 rounded-full border border-primary/40 bg-primary/6 pr-1 pl-3.5 text-[13px] font-medium text-link">
      {label}
      <button
        type="button"
        aria-label={clearLabel}
        onClick={onClear}
        className="grid size-7 place-items-center rounded-full hover:bg-primary/10"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </span>
  )
}
