import type { Schemas } from '@tig/api-client'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { roleLabel } from './role-label'

export type UserFilter = 'all' | 'unassigned' | 'active' | 'inactive'
export const USER_FILTERS: readonly UserFilter[] = ['all', 'unassigned', 'active', 'inactive']

export function UserStatusBadge({ status, label }: { status: 'active' | 'inactive'; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium',
        status === 'active' ? 'text-st-accepted' : 'text-st-deprecated',
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

function href(params: { q: string; filter: UserFilter; cursor?: string }): string {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.filter !== 'all') search.set('filter', params.filter)
  if (params.cursor) search.set('cursor', params.cursor)
  const query = search.toString()
  return query ? `/admin/users?${query}` : '/admin/users'
}

export async function UserTable({
  items,
  nextCursor,
  q,
  filter,
  paged,
}: {
  items: Schemas['UserDetailDto'][]
  nextCursor: string | null
  q: string
  filter: UserFilter
  paged: boolean
}) {
  const t = await getTranslations('users')
  const tAll = await getTranslations()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form action="/admin/users" role="search" className="flex w-full max-w-md gap-2">
          {filter !== 'all' ? <input type="hidden" name="filter" value={filter} /> : null}
          <label htmlFor="user-search" className="sr-only">
            {t('search')}
          </label>
          <input
            id="user-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            placeholder={t('search')}
            className="h-10 min-w-0 flex-1 rounded-full border bg-background px-4 text-sm placeholder:text-muted focus:border-primary focus:ring-3 focus:ring-primary/15 focus:outline-none"
          />
          <button
            type="submit"
            className="h-10 rounded-full bg-action px-5 text-sm font-bold text-white hover:bg-action-hover"
          >
            {t('searchSubmit')}
          </button>
        </form>
        <nav aria-label={t('filterLabel')} className="flex flex-wrap gap-1.5">
          {USER_FILTERS.map((option) => (
            <Link
              key={option}
              href={href({ q, filter: option })}
              aria-current={option === filter ? 'true' : undefined}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-bold transition-colors',
                option === filter
                  ? 'border-transparent bg-navy text-white'
                  : 'text-muted hover:border-muted hover:text-foreground',
              )}
            >
              {t(`filter.${option}`)}
            </Link>
          ))}
        </nav>
      </div>

      <div className="relative overflow-x-auto rounded-2xl border bg-surface shadow-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b bg-surface-2 text-xs text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-bold">
                {t('columns.name')}
              </th>
              <th scope="col" className="px-5 py-3 font-bold">
                {t('columns.team')}
              </th>
              <th scope="col" className="px-5 py-3 font-bold">
                {t('columns.roles')}
              </th>
              <th scope="col" className="px-5 py-3 font-bold">
                {t('columns.status')}
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">{t('columns.name')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-muted">
                  {t('empty')}
                </td>
              </tr>
            ) : (
              items.map((user) => (
                <tr key={user.id} className="group relative transition-colors hover:bg-sky/60">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {user.name}
                    </Link>
                    <p className="text-xs text-muted">{user.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-muted">
                    {user.team.orgUnit.name} · {user.team.name}
                  </td>
                  <td className="px-5 py-3.5">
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
                  <td className="px-5 py-3.5">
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

      {paged || nextCursor ? (
        <div className="flex justify-end gap-2">
          {paged ? (
            <Link
              href={href({ q, filter })}
              className="rounded-full border px-4 py-2 text-sm font-bold hover:bg-surface-2"
            >
              {t('first')}
            </Link>
          ) : null}
          {nextCursor ? (
            <Link
              href={href({ q, filter, cursor: nextCursor })}
              className="rounded-full bg-action px-4 py-2 text-sm font-bold text-white hover:bg-action-hover"
            >
              {t('next')}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
