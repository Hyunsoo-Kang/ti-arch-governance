'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Gauge, Landmark, Search, Server, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { hasFilters } from '@/shared/lib/list-filters'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { GradeBadge, RateMeter, StageBadge, StageDots } from './dashboard/grade-marks'
import {
  type AssessmentFilters,
  filtersFrom,
  LIST_GRADES,
  LIST_STAGES,
  listHref,
} from './dashboard/list-filters'
import { complianceQueries } from './queries'
import { routes } from '@/shared/lib/routes'

const DEFAULT_FILTERS = filtersFrom({})

const chip =
  'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-bold transition-colors has-[:checked]:border-transparent has-[:checked]:bg-action has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary'

export function AssessmentList({
  initial,
  campaigns,
  divisions,
  systemName,
}: {
  initial: AssessmentFilters
  campaigns: { id: string; name: string }[]
  divisions: { code: string; name: string }[]
  systemName: string | null
}) {
  const t = useTranslations('compliance.views.list')
  const te = useTranslations('emptyState')
  const tg = useTranslations('compliance.views.grade')
  const ts = useTranslations('compliance.views.stage')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<AssessmentFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const filtered = hasFilters(filters, DEFAULT_FILTERS)

  useEffect(() => {
    window.history.replaceState(null, '', listHref(filters))
  }, [filters])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'compliance-assessments')
  const pageSize = limit ?? 10
  const page = useQuery({
    ...complianceQueries.assessments(filters, pageSize),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
  })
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
  const shownSystem = systemName ?? items[0]?.system.name ?? null

  const toggle = (key: 'needsReview' | 'openActions' | 'overdue' | 'overdueActions') => (
    <label className={cn(chip, 'cursor-pointer text-muted hover:text-foreground')}>
      <input
        type="checkbox"
        className="sr-only"
        checked={filters[key]}
        onChange={(event) => set({ [key]: event.target.checked })}
      />
      {t(key)}
    </label>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-64"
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
          label={t('campaign')}
          value={filters.campaignId}
          options={[
            { value: 'all', label: t('all') },
            ...campaigns.map((c) => ({ value: c.id, label: c.name })),
            { value: 'adhoc', label: t('adhoc') },
          ]}
          onChange={(campaignId) => set({ campaignId })}
        />
        <FilterSelect
          label={t('division')}
          value={filters.division}
          options={[
            { value: 'all', label: t('all') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={(division) => set({ division })}
        />
        <FilterSelect
          label={t('stage')}
          value={filters.stage}
          options={LIST_STAGES.map((v) => ({ value: v, label: v === 'all' ? t('all') : ts(v) }))}
          onChange={(stage) => set({ stage })}
        />
        <FilterSelect
          label={t('grade')}
          value={filters.grade}
          options={LIST_GRADES.map((v) => ({ value: v, label: v === 'all' ? t('all') : tg(v) }))}
          onChange={(grade) => set({ grade })}
        />
        <div role="group" aria-label={t('conditions')} className="flex flex-wrap items-center gap-2">
          {toggle('openActions')}
          {toggle('overdueActions')}
          {toggle('overdue')}
          {toggle('needsReview')}
        </div>
        {filters.systemId ? (
          <span className="inline-flex h-9 items-center gap-1 rounded-full bg-primary/10 pr-1 pl-3.5 text-[13px] font-bold text-link">
            <Link
              href={routes.systems.compliance(filters.systemId, { name: shownSystem })}
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <Server aria-hidden className="size-4" />
              {shownSystem ?? t('system')}
            </Link>
            <button
              type="button"
              aria-label={t('clear', { name: shownSystem ?? t('system') })}
              onClick={() => set({ systemId: null })}
              className="grid size-7 place-items-center rounded-full hover:bg-primary/15"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ) : null}
        {filters.from || filters.to ? (
          <span className="inline-flex h-9 items-center gap-1 rounded-full bg-primary/10 pr-1 pl-3.5 text-[13px] font-bold text-link">
            {t('period', { from: filters.from, to: filters.to })}
            <button
              type="button"
              aria-label={t('clear', { name: t('period', { from: filters.from, to: filters.to }) })}
              onClick={() => set({ from: '', to: '' })}
              className="grid size-7 place-items-center rounded-full hover:bg-primary/15"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ) : null}
        {filters.groundCode ? (
          <span className="inline-flex h-9 items-center gap-1 rounded-full bg-st-rejected/10 pr-1 pl-3.5 text-[13px] font-bold text-st-rejected">
            <Landmark aria-hidden className="size-4" />
            {t('ground', {
              label:
                filters.groundItemNo !== null
                  ? `${filters.groundCode} #${filters.groundItemNo}`
                  : filters.groundCode,
            })}
            <button
              type="button"
              aria-label={t('clear', { name: filters.groundCode })}
              onClick={() => set({ groundCode: null, groundItemNo: null })}
              className="grid size-7 place-items-center rounded-full hover:bg-st-rejected/15"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ) : null}
        <Link
          href={routes.compliance.dashboard()}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold text-link hover:bg-surface"
        >
          <Gauge aria-hidden className="size-4" />
          {t('dashboard')}
        </Link>
      </div>

      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1"
      >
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
              <th scope="col" className="w-32 px-4 py-2.5 font-medium sm:w-36">
                {t('col.stage')}
              </th>
              <th scope="col" className="hidden w-32 px-4 py-2.5 font-medium lg:table-cell">
                {t('col.approval')}
              </th>
              <th scope="col" className="hidden w-32 px-4 py-2.5 font-medium md:table-cell">
                {t('col.grade')}
              </th>
              <th scope="col" className="hidden w-36 px-4 py-2.5 font-medium md:table-cell">
                {t('col.rate')}
              </th>
              <th scope="col" className="hidden w-28 px-4 py-2.5 font-medium xl:table-cell">
                {t('col.actions')}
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
                  { kind: 'badge', widths: ['w-[64px]', 'w-[52px]'] },
                  { kind: 'text', className: 'hidden lg:table-cell', widths: ['w-[72px]'] },
                  { kind: 'badge', className: 'hidden md:table-cell', widths: ['w-[56px]', 'w-[72px]'] },
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[96px]'] },
                  { kind: 'text', className: 'hidden xl:table-cell', widths: ['w-[56px]'] },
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
                    href={routes.compliance.detail(item.code)}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {item.title}
                  </Link>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    <span className="font-mono sm:hidden">{item.code} · </span>
                    {item.system.name} · {item.campaign?.name ?? t('adhoc')}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StageBadge stage={item.stage} />
                    {item.needsReview ? <NeedsReviewBadge /> : null}
                    {item.overdue ? (
                      <span className="text-[11px] font-black text-st-rejected">{t('overdueMark')}</span>
                    ) : null}
                  </span>
                </td>
                <td className="hidden px-4 py-3 lg:table-cell">
                  {item.stages.length > 0 ? (
                    <StageDots stages={item.stages} />
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td className="hidden px-4 py-2 md:table-cell">
                  {item.stage === 'approved' || item.stage === 'waived' || item.grade !== null ? (
                    <GradeBadge grade={item.grade} />
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-xs md:table-cell">
                  <RateMeter rate={item.rate} grade={item.grade} />
                </td>
                <td className="hidden px-4 py-3 text-xs xl:table-cell">
                  {item.actionCounts.open > 0 ? (
                    <span className={cn('font-bold', item.overdue ? 'text-st-rejected' : 'text-st-needs')}>
                      {t('openActionsCount', {
                        open: item.actionCounts.open,
                        total: item.actionCounts.total,
                      })}
                    </span>
                  ) : item.actionCounts.total > 0 ? (
                    <span className="text-muted">{t('actionsDone', { total: item.actionCounts.total })}</span>
                  ) : (
                    <span className="text-muted">{t('noActions')}</span>
                  )}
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
          <div className="px-4 py-6">
            <Alert tone="error">{problem(page.error)}</Alert>
          </div>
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
