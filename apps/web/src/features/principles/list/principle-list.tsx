'use client'

import { ClientFilter } from '@/shared/clients/client-filter'
import { useScopeNames } from '@/shared/clients/queries'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useCopied } from '@/shared/ui/use-copied'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { plainText } from '../principle-marks'
import {
  AREAS,
  clearedFilters,
  isFiltered,
  type PrincipleFilters,
  principleListUrl,
  type ScopeCode,
  STATUSES,
} from '../principle-filters'
import { useAllCatalog, usePrinciplePage, useTechCategories } from '../queries'
import { ROW_CLASS, ROW_HEIGHT, useDensity } from './density'
import { DensityToggle } from './density-toggle'
import { PrincipleRow } from './principle-row'
import { PrincipleSummary } from './principle-summary'

const SEARCH_MAX = 100
const FALLBACK_PAGE_SIZE = 10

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
  const te = useTranslations('emptyState')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<PrincipleFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const divisionName = useScopeNames(Object.fromEntries(divisions.map((d) => [d.code, d.name])))
  const [density, setDensity] = useDensity()
  const compact = density === 'compact'

  useEffect(() => {
    window.history.replaceState(null, '', principleListUrl(filters))
  }, [filters])

  const terms = useTechCategories()
  // 승인본 서술 발췌: 카탈로그(승인 원칙 전체)와 같은 캐시를 쓴다
  const catalog = useAllCatalog()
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
  const pageSize = limit ?? FALLBACK_PAGE_SIZE
  const page = usePrinciplePage(filters, pageSize, limit !== null)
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

  const [copied, copy] = useCopied()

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
            maxLength={SEARCH_MAX}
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
        <DensityToggle value={density} onChange={setDensity} />
      </div>

      <PrincipleSummary
        filters={filters}
        onArea={(area) => set({ area })}
        onStatus={(status) => set({ status })}
      />

      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-2xl border bg-background lg:min-h-0 lg:flex-1"
      >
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
                rowClassName={ROW_CLASS[density]}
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
            {items.map((item) => (
              <PrincipleRow
                key={item.code}
                item={item}
                density={density}
                excerpt={
                  compact
                    ? null
                    : (statements.get(item.code) ??
                      (item.terms.length > 0 ? item.terms.map((x) => x.label).join(' · ') : null))
                }
                inCatalog={statements.has(item.code)}
                divisionName={divisionName}
                copied={copied === item.code}
                onCopy={(text) => copy(text, item.code)}
                rowStyle={rowStyle}
              />
            ))}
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
          <EmptyState
            variant={isFiltered(filters) ? 'filtered' : 'empty'}
            title={t('empty')}
            hint={isFiltered(filters) ? te('filteredHint') : undefined}
            action={
              isFiltered(filters) ? (
                <ClearFiltersButton
                  label={t('clearFilters')}
                  onClick={() => {
                    setDraft('')
                    setFilters(clearedFilters(initial))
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
