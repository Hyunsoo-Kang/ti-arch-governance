'use client'

import type { Schemas } from '@tig/api-client'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { hasFilters } from '@/shared/lib/list-filters'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus } from '@/shared/ui/skeleton'
import {
  PROJECT_PHASES,
  PROJECT_SORTS,
  PROJECT_STATUSES,
  type ProjectFilters,
  projectFiltersFrom,
  projectUrlOf,
} from '../project-filters'
import { PAGE_SIZE, SEARCH_DEBOUNCE_MS } from '../project-limits'
import { useProjectList } from '../queries'
import { listQueryOf, rowRange } from './list-query'
import { PortfolioPulse } from './portfolio-pulse'
import { PortfolioRow } from './portfolio-row'
import { PortfolioTable } from './portfolio-table'
import { ViewToggle } from './view-toggle'

const DEFAULT_FILTERS = projectFiltersFrom({})

/**
 * 프로젝트 포트폴리오(012 FR-006): 단계 분포 띠·건강 묶음으로 거르고, 줄마다 건강·단계·다음 게이트·기간·수를 본다.
 * 기본은 주의가 필요한 순(진행 → 위험·주의·양호 → 가까운 게이트 기한 → 최근 활동). 표 보기로 바꿀 수 있다.
 */
export function ProjectList({
  initial,
  divisions,
}: {
  initial: ProjectFilters
  divisions: { code: Schemas['DivisionCode']; name: string }[]
}) {
  const t = useTranslations('projects')
  const te = useTranslations('emptyState')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const [q, setQ] = useState(initial.q)
  const set = (patch: Partial<ProjectFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const filtered = hasFilters(
    { ...filters, sort: DEFAULT_FILTERS.sort, view: DEFAULT_FILTERS.view },
    DEFAULT_FILTERS,
  )
  useEffect(() => {
    window.history.replaceState(null, '', projectUrlOf(filters))
  }, [filters])
  useEffect(() => {
    const timer = window.setTimeout(
      () => setFilters((f) => (f.q === q.trim() ? f : { ...f, q: q.trim(), page: 1 })),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [q])

  const pageSize = PAGE_SIZE[filters.view]
  const list = useProjectList(listQueryOf(filters, pageSize, divisions))
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const { pageCount, from, to } = rowRange(total, filters.page, pageSize)

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PortfolioPulse
        facets={list.data?.facets ?? null}
        phase={filters.phase}
        health={filters.health}
        onPhase={(phase) => set({ phase: filters.phase === phase ? 'all' : phase })}
        onHealth={(health) => set({ health })}
      />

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
          options={PROJECT_STATUSES.map((v) => ({
            value: v,
            label: v === 'all' ? t('all') : t(`status.${v}`),
          }))}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label={t('filter.phase')}
          value={filters.phase}
          options={[
            { value: 'all' as const, label: t('all') },
            ...PROJECT_PHASES.map((p) => ({ value: p, label: t(`phase.${p}`) })),
          ]}
          onChange={(phase) => set({ phase })}
        />
        <FilterSelect
          label={t('filter.sort')}
          value={filters.sort}
          options={PROJECT_SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
          onChange={(sort) => set({ sort })}
        />
        <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
            <SpringyInput
              size="sm"
              label={t('search')}
              value={q}
              onChange={(event) => setQ(event.target.value)}
              trailing={<Search aria-hidden className="size-4 text-muted" />}
            />
          </div>
          <ViewToggle value={filters.view} onChange={(view) => set({ view })} />
        </div>
      </div>

      {/* 비어도 화면 아래까지 — 다른 목록 화면처럼 상자가 남은 높이를 채운다 */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border bg-background">
        {list.isPending ? <LoadingStatus label={t('loading')} /> : null}
        {list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : null}
        {!list.isPending && !list.error && items.length === 0 ? (
          <EmptyState
            variant={filtered ? 'filtered' : 'empty'}
            title={t('empty')}
            hint={filtered ? te('filteredHint') : undefined}
            action={
              filtered ? (
                <ClearFiltersButton
                  onClick={() => {
                    setQ('')
                    setFilters({ ...DEFAULT_FILTERS, sort: filters.sort, view: filters.view })
                  }}
                />
              ) : undefined
            }
          />
        ) : null}
        {items.length > 0 ? (
          filters.view === 'table' ? (
            <PortfolioTable items={items} />
          ) : (
            <ol aria-label={t('caption')} className={cn('divide-y', list.isFetching && 'opacity-80')}>
              {items.map((p, i) => (
                <PortfolioRow key={p.id} project={p} index={i} />
              ))}
            </ol>
          )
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
