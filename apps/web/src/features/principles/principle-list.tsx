'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import {
  BookOpenText,
  Check,
  Copy,
  GitBranch,
  GitCompareArrows,
  Rows2,
  Rows4,
  Search,
  SearchX,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime, formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { AreaBadge, plainText, ScopeChips, StatusMark } from './principle-marks'
import { AREAS, type PrincipleFilters, type ScopeCode, STATUSES } from './principle-filters'
import { PrincipleSummary } from './principle-summary'

type Page = Schemas['PrinciplePageDto']
type Item = Page['items'][number]
type Density = 'comfortable' | 'compact'
const DENSITIES: readonly Density[] = ['comfortable', 'compact']
const DENSITY_KEY = 'tig.principles.density'
const ROW_HEIGHT: Record<Density, number> = { comfortable: 72, compact: 52 }
const COPIED_MS = 1500

function urlOf(filters: PrincipleFilters): string {
  const search = new URLSearchParams()
  if (filters.area !== 'all') search.set('area', filters.area)
  if (filters.status !== 'all') search.set('status', filters.status)
  if (filters.division !== 'all') search.set('division', filters.division)
  if (filters.termId) search.set('termId', filters.termId)
  if (filters.q) search.set('q', filters.q)
  if (filters.includeDeprecated) search.set('includeDeprecated', 'true')
  if (filters.page > 1) search.set('page', String(filters.page))
  const query = search.toString()
  return query ? `/principles?${query}` : '/principles'
}

export function PrincipleList({
  initial,
  divisions,
}: {
  initial: PrincipleFilters
  divisions: { code: ScopeCode; name: string }[]
}) {
  const t = useTranslations('principles.list')
  const ts = useTranslations('status')
  const tc = useTranslations('citation')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<PrincipleFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const divisionName = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  // 표시 밀도는 이 브라우저에만 기억한다(없거나 막혀 있으면 기본값)
  const [density, setDensity] = useState<Density>('comfortable')
  useEffect(() => {
    try {
      if (window.localStorage.getItem(DENSITY_KEY) === 'compact') setDensity('compact')
    } catch {
      // 저장소를 못 쓰면 기본 밀도
    }
  }, [])
  const changeDensity = (next: Density) => {
    setDensity(next)
    try {
      window.localStorage.setItem(DENSITY_KEY, next)
    } catch {
      // 기억만 못 할 뿐 화면은 바뀐다
    }
  }
  const compact = density === 'compact'

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const terms = useQuery({
    queryKey: ['terms', 'tech_category'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } })),
  })
  // 승인본 서술 발췌: 카탈로그(승인 원칙 전체)와 같은 캐시를 쓴다
  const catalog = useQuery({
    queryKey: ['catalog', 'all'],
    queryFn: () => unwrap(api.GET('/api/v1/principles/catalog', { params: { query: {} } })),
    staleTime: 60_000,
  })
  const statements = useMemo(() => {
    const map = new Map<string, string>()
    for (const area of catalog.data ?? [])
      for (const p of area.principles) map.set(p.code, plainText(p.statement))
    return map
  }, [catalog.data])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(
    boxRef,
    compact ? 'principles-compact' : 'principles',
    ROW_HEIGHT[density],
  )
  const pageSize = limit ?? 10
  const page = useQuery({
    queryKey: ['principles', filters, pageSize],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> =>
      unwrap(
        api.GET('/api/v1/principles', {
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

  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(null), COPIED_MS)
    return () => window.clearTimeout(id)
  }, [copied])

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
  const filtered =
    filters.area !== 'all' ||
    filters.status !== 'all' ||
    filters.division !== 'all' ||
    filters.termId !== null ||
    filters.q !== '' ||
    filters.includeDeprecated

  const excerptOf = (item: Item): string | null =>
    statements.get(item.code) ?? (item.terms.length > 0 ? item.terms.map((x) => x.label).join(' · ') : null)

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
        <div
          role="radiogroup"
          aria-label={t('density.label')}
          className="relative ml-auto hidden items-center gap-0.5 rounded-full bg-surface p-0.5 sm:flex"
        >
          <SlidingMark
            selector='[aria-checked="true"]'
            watch={density}
            className="rounded-full bg-background shadow-sm"
          />
          {DENSITIES.map((d) => {
            const Icon = d === 'compact' ? Rows4 : Rows2
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={density === d}
                aria-label={t(`density.${d}`)}
                title={t(`density.${d}`)}
                onClick={() => changeDensity(d)}
                className={cn(
                  'relative z-10 grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  density === d ? 'text-foreground' : 'text-muted hover:text-foreground',
                )}
              >
                <Icon aria-hidden strokeWidth={1.75} className="size-4" />
              </button>
            )
          })}
        </div>
      </div>

      <PrincipleSummary
        filters={filters}
        onArea={(area) => set({ area })}
        onStatus={(status) => set({ status })}
      />

      <div ref={boxRef} className="overflow-hidden rounded-2xl border bg-background lg:min-h-0 lg:flex-1">
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface/70 text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="hidden w-20 py-2.5 pr-2 pl-4 font-medium sm:table-cell">
                {t('col.area')}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium sm:pl-2">
                {t('col.name')}
              </th>
              <th scope="col" className="hidden w-48 px-3 py-2.5 font-medium lg:table-cell">
                {t('col.scope')}
              </th>
              <th scope="col" className="w-28 px-3 py-2.5 font-medium sm:w-40">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-16 px-3 py-2.5 font-medium md:table-cell">
                {t('col.version')}
              </th>
              <th scope="col" className="hidden w-24 px-3 py-2.5 text-right font-medium md:table-cell">
                {t('col.updated')}
              </th>
              <th scope="col" className="hidden w-[7.5rem] py-2.5 pr-3 pl-1 sm:table-cell">
                <span className="sr-only">{t('col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowClassName={compact ? 'h-[52px]' : 'h-[72px]'}
                columns={[
                  { kind: 'badge', className: 'hidden sm:table-cell', widths: ['w-[42px]'] },
                  compact ? 'name' : 'title',
                  { kind: 'pill', className: 'hidden lg:table-cell', widths: ['w-[64px]', 'w-[96px]'] },
                  'badge',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[22px]'] },
                  { kind: 'date', className: 'hidden md:table-cell' },
                  { kind: 'text', className: 'hidden sm:table-cell', widths: ['w-0'] },
                ]}
                rowStyle={rowStyle}
              />
            ) : null}
            {items.map((item) => {
              const excerpt = compact ? null : excerptOf(item)
              const citation = `${item.code}@v${item.versionNo}`
              const inCatalog = statements.has(item.code)
              return (
                <tr
                  key={item.code}
                  className={cn(
                    'relative transition-colors duration-150 hover:bg-surface/70 motion-reduce:transition-none',
                    compact ? 'h-[52px]' : 'h-[72px]',
                  )}
                  style={rowStyle}
                >
                  <td className="hidden py-2 pr-2 pl-4 align-middle sm:table-cell">
                    <AreaBadge area={item.area} />
                  </td>
                  <td className="min-w-0 px-4 py-2 align-middle sm:pl-2">
                    <div className={cn('flex min-w-0', compact ? 'items-baseline gap-3' : 'flex-col')}>
                      <span className="flex min-w-0 shrink-0 items-center gap-2">
                        <AreaBadge area={item.area} className="h-5 sm:hidden" />
                        <span className="font-mono text-[11px] text-muted">{item.code}</span>
                        {item.hasOpenDraft ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-st-review/10 px-1.5 text-[11px] font-semibold text-st-review">
                            <GitBranch aria-hidden strokeWidth={2} className="size-3" />
                            {t('revising')}
                          </span>
                        ) : null}
                      </span>
                      <Link
                        href={`/principles/${item.code}`}
                        className="block min-w-0 truncate text-sm font-semibold text-foreground after:absolute after:inset-0 hover:text-link focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                      >
                        {item.name}
                      </Link>
                      {excerpt ? (
                        <span className="mt-0.5 block truncate text-xs text-muted">{excerpt}</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="hidden px-3 py-2 align-middle lg:table-cell">
                    <ScopeChips scope={item.scope} names={divisionName} />
                  </td>
                  <td className="px-3 py-2 align-middle">
                    <StatusMark status={item.status} needsReview={item.needsReview} />
                  </td>
                  <td className="hidden px-3 py-2 align-middle font-mono text-xs text-muted md:table-cell">
                    {t('version', { n: item.versionNo })}
                  </td>
                  <td className="hidden px-3 py-2 text-right align-middle text-xs text-muted tabular-nums md:table-cell">
                    <time dateTime={item.updatedAt} title={formatKstDateTime(item.updatedAt)}>
                      {formatRelative(item.updatedAt)}
                    </time>
                  </td>
                  <td className="hidden py-2 pr-3 pl-1 align-middle sm:table-cell">
                    <div className="row-reveal relative z-10 flex justify-end gap-0.5">
                      <button
                        type="button"
                        aria-label={tc('copy', { citation })}
                        title={tc('copy', { citation })}
                        onClick={() => {
                          void navigator.clipboard
                            .writeText(`${citation} ${item.name}`)
                            .then(() => setCopied(item.code))
                        }}
                        className={actionClass}
                      >
                        {copied === item.code ? (
                          <Check aria-hidden className="m-check-pop size-4 text-st-accepted" />
                        ) : (
                          <Copy aria-hidden strokeWidth={1.75} className="size-4" />
                        )}
                      </button>
                      {inCatalog ? (
                        <Link
                          href={`/principles/catalog?p=${item.code}`}
                          aria-label={t('actions.catalog', { code: item.code })}
                          title={t('actions.catalog', { code: item.code })}
                          className={actionClass}
                        >
                          <BookOpenText aria-hidden strokeWidth={1.75} className="size-4" />
                        </Link>
                      ) : null}
                      {item.versionNo > 1 ? (
                        <Link
                          href={`/principles/${item.code}/compare`}
                          aria-label={t('actions.compare', { code: item.code })}
                          title={t('actions.compare', { code: item.code })}
                          className={actionClass}
                        >
                          <GitCompareArrows aria-hidden strokeWidth={1.75} className="size-4" />
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <span className="sr-only" aria-live="polite">
          {copied ? tc('copied') : ''}
        </span>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : page.error ? (
          // 오류는 표 상자 안에 둔다: 표 위에 생겼다 없어지면 표 높이·행 수가 바뀌며 다시 불러온다
          <div className="px-4 py-6">
            <Alert tone="error">{problem(page.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
            <span className="grid size-11 place-items-center rounded-2xl bg-surface text-muted">
              <SearchX aria-hidden strokeWidth={1.5} className="size-5" />
            </span>
            <p className="text-sm text-muted">{t('empty')}</p>
            {filtered ? (
              <button
                type="button"
                onClick={() => {
                  setDraft('')
                  setFilters({
                    ...initial,
                    area: 'all',
                    status: 'all',
                    division: 'all',
                    termId: null,
                    q: '',
                    includeDeprecated: false,
                    page: 1,
                  })
                }}
                className="h-8 rounded-full px-3 text-[13px] font-semibold text-link hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {t('clearFilters')}
              </button>
            ) : null}
          </div>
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

const actionClass =
  'grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-background hover:text-foreground hover:shadow-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'
