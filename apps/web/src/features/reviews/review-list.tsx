'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Route, Search } from 'lucide-react'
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
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { ResultBadge, ReviewStatusBadge } from './review-badges'
import { LIST_STATUSES, RESULTS, type ReviewFilters, urlOf } from './review-filters'
import { StageDots } from './approval-rail'

type Page = Schemas['ReviewPageDto']

/** 리뷰 목록(005 FR-030): 상태·결과·게이트 필터, 검색, 화면 높이에 맞춘 페이지 */
export function ReviewList({
  initial,
  gates,
}: {
  initial: ReviewFilters
  gates: { id: string; name: string }[]
}) {
  const t = useTranslations('reviews.list')
  const tst = useTranslations('reviews.status')
  const tr = useTranslations('reviews.result')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<ReviewFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'reviews')
  const pageSize = limit ?? 10
  const page = useQuery({
    queryKey: ['reviews', filters, pageSize],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> =>
      unwrap(
        api.GET('/api/v1/reviews', {
          params: {
            query: {
              ...(filters.status !== 'all' ? { status: filters.status } : {}),
              ...(filters.result !== 'all' ? { result: filters.result } : {}),
              ...(filters.gateId !== 'all' ? { gateId: filters.gateId } : {}),
              ...(filters.systemId ? { systemId: filters.systemId } : {}),
              ...(filters.openFindings ? { openFindings: true } : {}),
              ...(filters.q ? { q: filters.q } : {}),
              ...(filters.project !== 'all' ? { project: filters.project } : {}),
              page: filters.page,
              limit: pageSize,
            },
          },
        }),
      ),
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
          options={LIST_STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : tst(v) }))}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label={t('result')}
          value={filters.result}
          options={RESULTS.map((v) => ({ value: v, label: v === 'all' ? t('all') : tr(v) }))}
          onChange={(result) => set({ result })}
        />
        <FilterSelect
          label={t('gate')}
          value={filters.gateId}
          options={[{ value: 'all', label: t('all') }, ...gates.map((g) => ({ value: g.id, label: g.name }))]}
          onChange={(gateId) => set({ gateId })}
        />
        <ProjectFilter value={filters.project} onChange={(project) => set({ project })} />
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={filters.openFindings}
            onChange={(event) => set({ openFindings: event.target.checked })}
          />
          {t('openFindings')}
        </label>
        {filters.systemId ? (
          <Link
            href={`/systems/${filters.systemId}/reviews${items[0] ? `?name=${encodeURIComponent(items[0].system.name)}` : ''}`}
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold text-link hover:bg-surface"
          >
            <Route aria-hidden className="size-4" />
            {t('gateStatus')}
          </Link>
        ) : null}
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
              <th scope="col" className="hidden w-28 px-4 py-2.5 font-medium md:table-cell">
                {t('col.gate')}
              </th>
              <th scope="col" className="hidden w-36 px-4 py-2.5 font-medium lg:table-cell">
                {t('col.progress')}
              </th>
              <th scope="col" className="w-32 px-4 py-2.5 font-medium sm:w-48">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-28 px-4 py-2.5 font-medium xl:table-cell">
                {t('col.findings')}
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
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[48px]', 'w-[64px]'] },
                  { kind: 'text', className: 'hidden lg:table-cell', widths: ['w-[72px]'] },
                  'badge',
                  { kind: 'text', className: 'hidden xl:table-cell', widths: ['w-[56px]'] },
                  { kind: 'date', className: 'hidden lg:table-cell' },
                ]}
              />
            ) : null}
            {items.map((item) => {
              const open =
                item.findingCounts.open.high + item.findingCounts.open.medium + item.findingCounts.open.low
              return (
                <tr
                  key={item.code}
                  className="relative h-14 transition-colors hover:bg-surface"
                  style={rowStyle}
                >
                  <td className="hidden px-4 py-3 font-mono text-xs text-muted sm:table-cell">{item.code}</td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/reviews/${item.code}`}
                      className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                    >
                      {item.title}
                    </Link>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      <span className="font-mono sm:hidden">{item.code} · </span>
                      {item.system.name} · {item.cycle.name}
                      {item.project ? ` · ${item.project.name}` : ''}
                    </span>
                  </td>
                  <td className="hidden truncate px-4 py-3 font-bold text-brand md:table-cell">
                    {item.gate.name}
                  </td>
                  <td className="hidden px-4 py-3 lg:table-cell">
                    <StageDots stages={item.stages} />
                  </td>
                  <td className="px-4 py-2">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {item.result ? (
                        <ResultBadge result={item.result} />
                      ) : (
                        <ReviewStatusBadge status={item.status} />
                      )}
                      {item.needsReview ? <NeedsReviewBadge /> : null}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-xs xl:table-cell">
                    {open > 0 ? (
                      <span
                        className={
                          item.findingCounts.open.high > 0 ? 'font-bold text-st-rejected' : 'text-muted'
                        }
                      >
                        {t('findings', { open })}
                      </span>
                    ) : (
                      <span className="text-muted">{t('noFindings')}</span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-right text-xs text-muted tabular-nums lg:table-cell">
                    {formatRelative(item.updatedAt)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : page.error ? (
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
