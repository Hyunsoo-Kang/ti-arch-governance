'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ChevronRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Pagination } from '@/shared/ui/pagination'
import { Segment } from '@/shared/ui/segment'

type Page = Schemas['PrinciplePageDto']
const PAGE_SIZE = 20
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { AREAS, type PrincipleFilters, type ScopeCode, STATUSES } from './principle-filters'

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
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [draft, setDraft] = useState(initial.q)
  const set = (patch: Partial<PrincipleFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const divisionName = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])

  const terms = useQuery({
    queryKey: ['terms', 'tech_category'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } })),
  })
  const page = useQuery({
    queryKey: ['principles', filters],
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
              limit: PAGE_SIZE,
            },
          },
        }),
      ),
  })
  const items = page.data?.items ?? []
  const total = page.data?.total ?? 0
  const pageCount = page.data ? Math.max(1, Math.ceil(total / page.data.limit)) : 1
  const from = total > 0 ? (filters.page - 1) * PAGE_SIZE + 1 : 0
  const to = Math.min(total, filters.page * PAGE_SIZE)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-2xl border bg-surface p-4">
        <form
          role="search"
          className="flex w-full max-w-xl items-center gap-2"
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
            className="min-w-0 flex-1"
            trailing={<Search aria-hidden className="size-4 text-muted" />}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            type="submit"
            className="h-9 shrink-0 rounded-full bg-action px-5 text-sm font-bold text-white transition-colors hover:bg-action-hover"
          >
            {t('searchSubmit')}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Segment
            label={t('area')}
            options={AREAS}
            value={filters.area}
            onChange={(area) => set({ area })}
            text={(v) => (v === 'all' ? t('allAreas') : v)}
          />
          <span aria-hidden className="hidden h-6 w-px bg-border md:block" />
          <Segment
            label={t('status')}
            options={STATUSES}
            value={filters.status}
            onChange={(status) => set({ status })}
            text={(v) => (v === 'all' ? t('allStatuses') : ts(v))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Segment
            label={t('division')}
            options={['all', ...divisions.map((d) => d.code)] as const}
            value={filters.division}
            onChange={(division) => set({ division })}
            text={(v) => (v === 'all' ? t('allDivisions') : (divisionName[v] ?? v))}
          />
          <label className="inline-flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={filters.includeDeprecated}
              onChange={(event) => set({ includeDeprecated: event.target.checked })}
            />
            {t('includeDeprecated')}
          </label>
        </div>
        {(terms.data ?? []).length > 0 ? (
          <div role="group" aria-label={t('terms')} className="flex flex-wrap gap-1.5">
            {(terms.data ?? []).map((term) => {
              const on = filters.termId === term.id
              return (
                <button
                  key={term.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ termId: on ? null : term.id })}
                  className={cn(
                    'h-8 rounded-full border px-3 text-xs font-bold transition-colors',
                    on ? 'border-primary bg-primary/10 text-primary' : 'text-muted hover:text-foreground',
                  )}
                >
                  {term.label}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {page.error ? <Alert tone="error">{problem(page.error)}</Alert> : null}
      {page.isPending ? (
        <p className="py-10 text-center text-sm text-muted">{t('loading')}</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border bg-surface p-10 text-center text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-surface">
          {items.map((item) => (
            <li key={item.code}>
              <Link
                href={`/principles/${item.code}`}
                className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
              >
                <span className="w-28 shrink-0 font-mono text-xs font-bold text-muted">{item.code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{item.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>
                      {item.scope.kind === 'common'
                        ? t('common')
                        : (item.scope.codes ?? []).map((c) => divisionName[c] ?? c).join(' · ')}
                    </span>
                    {item.terms.map((term) => (
                      <span key={term.id}>#{term.label}</span>
                    ))}
                    <span>{formatRelative(item.updatedAt)}</span>
                  </span>
                </span>
                {item.needsReview ? <NeedsReviewBadge /> : null}
                {item.hasOpenDraft ? (
                  <span className="text-xs font-bold text-st-review">{t('revising')}</span>
                ) : null}
                <StatusBadge status={item.status} />
                <ChevronRight
                  aria-hidden
                  className="size-4 text-muted transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted tabular-nums">{t('range', { from, to, total })}</p>
          <Pagination
            page={filters.page}
            pageCount={pageCount}
            onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
          />
        </div>
      ) : null}
    </div>
  )
}
