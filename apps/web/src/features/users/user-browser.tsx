'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { Pagination } from '@/shared/ui/pagination'
import { roleLabel } from './role-label'
import { USER_FILTERS, type UserFilter } from './user-filter'
import { UserStatusBadge } from './user-status-badge'

const ROW = 56
const HEAD = 44
const MOBILE_ROWS = 10
const WIDE = '(min-width: 1024px)'

function fit(box: HTMLElement): { rows: number; height: number | null } {
  if (!window.matchMedia(WIDE).matches) return { rows: MOBILE_ROWS, height: null }
  const space = box.clientHeight - HEAD
  const rows = Math.max(3, Math.floor(space / ROW))
  return { rows, height: Math.floor((space / rows) * 100) / 100 }
}

function urlOf(q: string, filter: UserFilter, page: number): string {
  const search = new URLSearchParams()
  if (q) search.set('q', q)
  if (filter !== 'all') search.set('filter', filter)
  if (page > 1) search.set('page', String(page))
  const query = search.toString()
  return query ? `/admin/users?${query}` : '/admin/users'
}

export function UserBrowser({
  initialQ,
  initialFilter,
  initialPage,
}: {
  initialQ: string
  initialFilter: UserFilter
  initialPage: number
}) {
  const t = useTranslations('users')
  const tAll = useTranslations()
  const [draft, setDraft] = useState(initialQ)
  const [q, setQ] = useState(initialQ)
  const [filter, setFilter] = useState(initialFilter)
  const [page, setPage] = useState(initialPage)
  const [limit, setLimit] = useState<number | null>(null)
  const [rowHeight, setRowHeight] = useState<number | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const next = fit(box)
      setLimit(next.rows)
      setRowHeight(next.height)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const query = useQuery({
    queryKey: ['users', q, filter, page, limit],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/users', {
          params: {
            query: {
              ...(q ? { q } : {}),
              ...(filter === 'unassigned' ? { unassigned: true } : {}),
              ...(filter === 'active' || filter === 'inactive' ? { status: filter } : {}),
              page,
              limit: limit ?? MOBILE_ROWS,
            },
          },
        }),
      ),
  })
  const data = query.data
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  useEffect(() => {
    if (data && page > pageCount) setPage(pageCount)
  }, [data, page, pageCount])

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(q, filter, page))
  }, [q, filter, page])

  const from = data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0
  const to = data ? Math.min(data.total, from + data.items.length - 1) : 0
  const rowStyle = rowHeight ? { height: rowHeight } : undefined
  const skeleton = Array.from({ length: limit ?? 6 }, (_, i) => i)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          role="search"
          className="flex w-full max-w-md gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            setQ(draft.trim())
            setPage(1)
          }}
        >
          <label htmlFor="user-search" className="sr-only">
            {t('search')}
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id="user-search"
              type="search"
              value={draft}
              maxLength={100}
              placeholder={t('search')}
              onChange={(event) => setDraft(event.target.value)}
              className="h-10 w-full rounded-full border bg-background pr-4 pl-10 text-sm placeholder:text-muted focus:border-primary focus:ring-3 focus:ring-primary/15 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-full bg-action px-5 text-sm font-bold text-white hover:bg-action-hover"
          >
            {t('searchSubmit')}
          </button>
        </form>
        <div role="group" aria-label={t('filterLabel')} className="flex flex-wrap gap-1.5">
          {USER_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === filter}
              onClick={() => {
                setFilter(option)
                setPage(1)
              }}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-bold transition-colors',
                option === filter
                  ? 'border-transparent bg-action text-white'
                  : 'text-muted hover:border-muted hover:text-foreground',
              )}
            >
              {t(`filter.${option}`)}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={boxRef}
        className="relative overflow-x-auto rounded-2xl border bg-surface shadow-card lg:min-h-0 lg:flex-1 lg:overflow-hidden"
      >
        {query.isFetching && data ? (
          <span aria-hidden className="m-progress absolute inset-x-0 top-0 z-10 h-0.5 bg-primary" />
        ) : null}
        <table className="w-full min-w-[720px] table-fixed text-left text-sm" aria-busy={query.isFetching}>
          <thead className="border-b bg-surface-2 text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="w-[34%] px-5 font-bold">
                {t('columns.name')}
              </th>
              <th scope="col" className="w-[24%] px-5 font-bold">
                {t('columns.team')}
              </th>
              <th scope="col" className="px-5 font-bold">
                {t('columns.roles')}
              </th>
              <th scope="col" className="w-28 px-5 font-bold">
                {t('columns.status')}
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">{t('open')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {!data ? (
              skeleton.map((i) => (
                <tr key={i} className="h-14" style={rowStyle}>
                  <td colSpan={5} className="px-5">
                    <span className="block h-3 w-1/3 animate-pulse rounded-full bg-surface-2" />
                  </td>
                </tr>
              ))
            ) : data.items.length === 0 ? (
              <tr className="h-14" style={rowStyle}>
                <td colSpan={5} className="px-5 text-center text-muted">
                  {t('empty')}
                </td>
              </tr>
            ) : (
              data.items.map((user) => (
                <tr
                  key={user.id}
                  className="group relative h-14 transition-colors hover:bg-sky/60"
                  style={rowStyle}
                >
                  <td className="truncate px-5">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {user.name}
                    </Link>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </td>
                  <td className="truncate px-5 text-muted">
                    {user.team.orgUnit.name} · {user.team.name}
                  </td>
                  <td className="truncate px-5">
                    {user.unassigned ? (
                      <span className="rounded-full bg-st-needs/10 px-2 py-0.5 text-xs font-bold text-st-needs">
                        {t('unassigned')}
                      </span>
                    ) : (
                      <span className="text-foreground">
                        {user.roles
                          .slice(0, 2)
                          .map((r) => roleLabel(tAll, r))
                          .join(', ')}
                        {user.roles.length > 2 ? (
                          <span className="ml-1 text-xs text-muted">+{user.roles.length - 2}</span>
                        ) : null}
                      </span>
                    )}
                  </td>
                  <td className="px-5">
                    <UserStatusBadge status={user.status} label={t(`status.${user.status}`)} />
                  </td>
                  <td className="pr-4 text-muted">
                    <ChevronRight
                      aria-hidden
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex min-h-9 items-center justify-between gap-4">
        <p className="text-sm text-muted" aria-live="polite">
          {data ? (
            <>
              <span className="font-bold text-foreground">{t('total', { total: data.total })}</span>
              {data.total > 0 ? <span className="ml-2 tabular-nums">{t('range', { from, to })}</span> : null}
            </>
          ) : null}
        </p>
        <Pagination page={page} pageCount={pageCount} onChange={setPage} />
      </div>
    </div>
  )
}
