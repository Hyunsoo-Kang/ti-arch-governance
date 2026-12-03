'use client'

import {
  keepPreviousData,
  type QueryKey,
  type UseQueryOptions,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useRef, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import type { CatalogPageArgs } from '../queries'
import type { CatalogEntry, CatalogNamespace } from './catalog-ns'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'

type Page = { items: CatalogEntry[]; total: number }

export function CatalogTable<TPage extends Page, K extends QueryKey>({
  ns,
  fitKey,
  page: pageQuery,
  invalidateKey,
  detailHeader,
  detail,
  actionsClassName,
  create,
  actions,
}: {
  ns: CatalogNamespace
  fitKey: string
  page: (args: CatalogPageArgs) => UseQueryOptions<TPage, Error, TPage, K>
  invalidateKey: QueryKey
  detailHeader: string
  detail: (item: TPage['items'][number]) => ReactNode
  actionsClassName: string
  create: (refresh: () => void) => ReactNode
  actions: (item: TPage['items'][number], refresh: () => void) => ReactNode
}) {
  const t = useTranslations(ns)
  const te = useTranslations('emptyState')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [page, setPage] = useState(1)
  const filtered = q !== '' || includeInactive
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, fitKey)
  const pageSize = limit ?? 10
  const filters = `${q}|${includeInactive}|${page}`
  const list = useQuery({
    ...pageQuery({ q, includeInactive, page, pageSize }),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
  })
  // 검색·페이지를 바꿀 때만 스켈레톤(행 수만 바뀌면 기존 행 유지)
  const shownFor = useRef(filters)
  if (list.data && !list.isPlaceholderData) shownFor.current = filters
  const loading =
    !list.isError &&
    (limit === null || list.isPending || (list.isPlaceholderData && shownFor.current !== filters))
  const refresh = () => void client.invalidateQueries({ queryKey: invalidateKey })
  const items: TPage['items'] = loading ? [] : (list.data?.items ?? [])
  const total = list.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total > 0 ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-72"
          onSubmit={(event) => {
            event.preventDefault()
            setQ(draft.trim())
            setPage(1)
          }}
        >
          <SpringyInput
            label={t('search')}
            size="sm"
            value={draft}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(e) => setDraft(e.target.value)}
          />
        </form>
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={includeInactive}
            onChange={(e) => {
              setIncludeInactive(e.target.checked)
              setPage(1)
            }}
          />
          {t('includeInactive')}
        </label>
        <span className="ml-auto">{create(refresh)}</span>
      </div>
      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1"
      >
        <table className="w-full table-fixed text-[13px]">
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="px-4 font-medium">
                {t('columns.name')}
              </th>
              <th scope="col" className="hidden w-48 px-4 font-medium md:table-cell">
                {detailHeader}
              </th>
              <th scope="col" className="w-40 px-4 font-medium">
                {t('columns.status')}
              </th>
              <th scope="col" className={cn(actionsClassName, 'px-4')} />
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  'title',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[96px]', 'w-[132px]'] },
                  { kind: 'text', widths: ['w-[40px]'] },
                  { kind: 'pill', widths: ['w-[180px]'] },
                ]}
              />
            ) : null}
            {items.map((item) => (
              <tr key={item.id} className="h-14 hover:bg-surface" style={rowStyle}>
                <td className="px-4">
                  <span className="block truncate font-medium">{item.name}</span>
                  {item.aliases.length > 0 ? (
                    <span className="block truncate text-xs text-muted">{item.aliases.join(', ')}</span>
                  ) : null}
                </td>
                <td className="hidden truncate px-4 text-muted md:table-cell">{detail(item)}</td>
                <td className="px-4 text-xs text-muted">
                  {item.mergedInto
                    ? t('mergedInto', { name: item.mergedInto.name })
                    : item.active
                      ? t('active')
                      : t('inactive')}
                </td>
                <td className="px-4">
                  <span className="flex justify-end gap-1 whitespace-nowrap [&_button]:whitespace-nowrap">
                    {actions(item, refresh)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus />
        ) : list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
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
                    setQ('')
                    setIncludeInactive(false)
                    setPage(1)
                  }}
                />
              ) : undefined
            }
          />
        ) : null}
      </div>
      <ListFooter
        total={list.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('rangeShort', { from, to })}
        page={page}
        pageCount={pageCount}
        onChange={setPage}
      />
      <p className="text-xs text-muted">{t('note')}</p>
    </div>
  )
}
