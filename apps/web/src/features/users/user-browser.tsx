'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ListFooter } from '@/shared/ui/list-footer'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { roleLabel } from './role-label'
import { ROLE_META } from './role-meta'
import { USER_FILTERS, type UserFilter } from './user-filter'
import { UserStatusBadge } from './user-status-badge'
import { SkeletonRows } from '@/shared/ui/skeleton'
import { routes, withQuery } from '@/shared/lib/routes'
import { userQueries } from './queries'
import { ClearFiltersButton, EmptyRow } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'

function urlOf(q: string, filter: UserFilter, page: number): string {
  return withQuery(routes.admin.users(), {
    q,
    filter: filter === 'all' ? null : filter,
    page: page > 1 ? page : null,
  })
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
  const te = useTranslations('emptyState')
  const t = useTranslations('users')
  const tAll = useTranslations()
  const [draft, setDraft] = useState(initialQ)
  const [q, setQ] = useState(initialQ)
  const [filter, setFilter] = useState(initialFilter)
  const [page, setPage] = useState(initialPage)
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'users')

  const query = useQuery({
    ...userQueries.page({ q, filter, page, limit }),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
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
  const filtered = q !== '' || filter !== 'all'

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-80"
          onSubmit={(event) => {
            event.preventDefault()
            setQ(draft.trim())
            setPage(1)
          }}
        >
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            name="q"
            value={draft}
            maxLength={100}
            autoComplete="off"
            size="sm"
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
        <FilterSelect
          label={t('filterLabel')}
          value={filter}
          options={USER_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
          onChange={(next) => {
            setFilter(next)
            setPage(1)
          }}
        />
      </div>

      <div
        ref={boxRef}
        className="relative overflow-x-auto rounded-xl border bg-background lg:min-h-0 lg:flex-1 lg:overflow-hidden"
      >
        {query.isFetching && data ? (
          <span aria-hidden className="m-progress absolute inset-x-0 top-0 z-10 h-0.5 bg-primary" />
        ) : null}
        <table className="w-full min-w-[720px] table-fixed text-left text-sm" aria-busy={query.isFetching}>
          <thead className="border-b bg-surface text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="w-[34%] px-5 font-medium">
                {t('columns.name')}
              </th>
              <th scope="col" className="w-[24%] px-5 font-medium">
                {t('columns.team')}
              </th>
              <th scope="col" className="px-5 font-medium">
                {t('columns.roles')}
              </th>
              <th scope="col" className="w-28 px-5 font-medium">
                {t('columns.status')}
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">{t('open')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {query.isError ? (
              <tr>
                <td colSpan={5} className="p-0">
                  <QueryError query={query} />
                </td>
              </tr>
            ) : !data || query.isPlaceholderData ? (
              <SkeletonRows
                rows={limit ?? 0}
                columns={[
                  { kind: 'avatar', className: 'px-5' },
                  { kind: 'text', className: 'px-5', widths: ['w-[114px]'] },
                  { kind: 'pill', className: 'px-5' },
                  { kind: 'badge', className: 'px-5' },
                  { kind: 'icon', className: 'px-2' },
                ]}
                rowStyle={rowStyle}
              />
            ) : data.items.length === 0 ? (
              <EmptyRow
                colSpan={5}
                minHeight={rowStyle && limit ? rowStyle.height * limit : undefined}
                variant={filtered ? 'filtered' : 'empty'}
                title={t('empty')}
                hint={filtered ? te('filteredHint') : undefined}
                action={
                  filtered ? (
                    <ClearFiltersButton
                      onClick={() => {
                        setDraft('')
                        setQ('')
                        setFilter('all')
                        setPage(1)
                      }}
                    />
                  ) : undefined
                }
              />
            ) : (
              data.items.map((user) => (
                <tr
                  key={user.id}
                  className="group relative h-14 transition-colors hover:bg-surface"
                  style={rowStyle}
                >
                  <td className="px-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        data-initial={user.name.slice(0, 1)}
                        className={cn(
                          'grid size-9 shrink-0 place-items-center rounded-full text-sm font-black before:content-[attr(data-initial)]',
                          user.status === 'active' ? 'bg-primary/10 text-link' : 'bg-surface-2 text-muted',
                        )}
                      />
                      <div className="min-w-0">
                        <Link
                          href={routes.admin.user(user.id)}
                          className="block truncate font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none"
                        >
                          {user.name}
                        </Link>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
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
                      <span className="flex min-w-0 items-center gap-1.5">
                        {user.roles.slice(0, 2).map((r) => {
                          const { icon: Icon, tile } = ROLE_META[r.role]
                          return (
                            <span
                              key={r.id}
                              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border bg-background py-0.5 pr-2.5 pl-0.5 text-xs font-bold text-foreground"
                            >
                              <span
                                className={cn('grid size-5 shrink-0 place-items-center rounded-full', tile)}
                              >
                                <Icon aria-hidden className="size-3" />
                              </span>
                              <span className="truncate">{roleLabel(tAll, r)}</span>
                            </span>
                          )
                        })}
                        {user.roles.length > 2 ? (
                          <span className="text-xs font-bold text-muted">+{user.roles.length - 2}</span>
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

      <ListFooter
        total={data ? data.total : null}
        totalLabel={t('total', { total: data?.total ?? 0 })}
        rangeLabel={t('range', { from, to })}
        page={page}
        pageCount={pageCount}
        onChange={setPage}
      />
    </div>
  )
}
