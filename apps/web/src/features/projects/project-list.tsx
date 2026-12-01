'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { ProjectPeriod, ProjectStatusBadge } from './project-parts'

type Page = Schemas['ProjectPageDto']
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
const STATUSES = ['all', 'active', 'closed'] as const

export interface ProjectFilters {
  division: string
  status: (typeof STATUSES)[number]
  q: string
  page: number
}

export function projectFiltersFrom(query: Record<string, string | string[]>): ProjectFilters {
  const one = (k: string) => (typeof query[k] === 'string' ? query[k] : '')
  const status = STATUSES.find((s) => s === one('status')) ?? 'active'
  return {
    division: one('division') || 'all',
    status,
    q: one('q'),
    page: Math.max(1, Number(one('page')) || 1),
  }
}

function urlOf(f: ProjectFilters): string {
  const p = new URLSearchParams()
  if (f.division !== 'all') p.set('division', f.division)
  if (f.status !== 'active') p.set('status', f.status)
  if (f.q) p.set('q', f.q)
  if (f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return `/projects${s ? `?${s}` : ''}`
}

/** 프로젝트 목록(007 FR-030): 부문·상태·검색, 화면 높이에 맞춘 번호 페이지 */
export function ProjectList({
  initial,
  divisions,
}: {
  initial: ProjectFilters
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('projects')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [q, setQ] = useState(initial.q)
  const set = (patch: Partial<ProjectFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  useEffect(() => {
    window.history.replaceState(null, '', urlOf(filters))
  }, [filters])
  useEffect(() => {
    const timer = window.setTimeout(
      () => setFilters((f) => (f.q === q.trim() ? f : { ...f, q: q.trim(), page: 1 })),
      300,
    )
    return () => window.clearTimeout(timer)
  }, [q])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'projects')
  const pageSize = limit ?? 10
  const query = {
    ...(filters.division !== 'all' ? { division: filters.division as DivisionCode } : {}),
    ...(filters.status !== 'all' ? { status: filters.status } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    page: filters.page,
    limit: pageSize,
  }
  const list = useQuery({
    queryKey: ['projects', query],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> => unwrap(api.GET('/api/v1/projects', { params: { query } })),
  })
  const loading = !list.isError && (limit === null || list.isPending)
  const items = loading ? [] : (list.data?.items ?? [])
  const total = list.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total > 0 ? (filters.page - 1) * pageSize + 1 : 0
  const to = Math.min(total, filters.page * pageSize)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          label={t('filter.division')}
          value={filters.division}
          options={[
            { value: 'all', label: t('all') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={(division) => set({ division })}
        />
        <FilterSelect
          label={t('filter.status')}
          value={filters.status}
          options={STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : t(`status.${v}`) }))}
          onChange={(status) => set({ status })}
        />
        <div className="ml-auto w-full sm:w-64">
          <SpringyInput
            size="sm"
            label={t('search')}
            value={q}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
        </div>
      </div>

      <div ref={boxRef} className="overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1">
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.name')}
              </th>
              <th scope="col" className="hidden w-56 px-4 py-2.5 font-medium md:table-cell">
                {t('col.systems')}
              </th>
              <th scope="col" className="hidden w-48 px-4 py-2.5 font-medium sm:table-cell">
                {t('col.period')}
              </th>
              <th scope="col" className="w-24 px-4 py-2.5 font-medium">
                {t('col.status')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  'title',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[120px]', 'w-[160px]'] },
                  { kind: 'date', className: 'hidden sm:table-cell' },
                  'badge',
                ]}
              />
            ) : null}
            {items.map((p) => (
              <tr key={p.id} className="relative h-14 transition-colors hover:bg-surface" style={rowStyle}>
                <td className="px-4 py-2">
                  <Link
                    href={`/projects/${p.id}`}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {p.name}
                  </Link>
                  <span className="mt-0.5 block truncate font-mono text-xs text-muted">
                    {p.divisionName} / {p.code}
                  </span>
                </td>
                <td className="hidden truncate px-4 py-2 text-muted md:table-cell">
                  {p.systems.length === 0 ? '—' : p.systems.map((s) => s.name).join(', ')}
                </td>
                <td className="hidden px-4 py-2 sm:table-cell">
                  <ProjectPeriod startsOn={p.startsOn} endsOn={p.endsOn} />
                </td>
                <td className="px-4 py-2">
                  <ProjectStatusBadge status={p.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : null}
      </div>
      <ListFooter
        total={list.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('range', { from, to })}
        page={filters.page}
        pageCount={pageCount}
        onChange={(page) => setFilters((f) => ({ ...f, page }))}
      />
    </div>
  )
}
