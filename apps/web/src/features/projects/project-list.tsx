'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, GitBranch, LayoutList, Search, ShieldCheck, Table2, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { stagger } from '@/shared/ui/record'
import { LoadingStatus } from '@/shared/ui/skeleton'
import {
  HEALTH_LEVELS,
  PROJECT_PHASES,
  PROJECT_SORTS,
  PROJECT_STATUSES as STATUSES,
  type ProjectFilters,
  projectUrlOf as urlOf,
} from './project-filters'
import {
  DueText,
  HEALTH_META,
  HealthDot,
  PeriodBar,
  PhaseTrack,
  ProjectStatusBadge,
  useSignalText,
} from './project-parts'

type Page = Schemas['ProjectPageDto']
type Item = Schemas['ProjectListItemDto']
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'

const PAGE_SIZE = { rows: 12, table: 20 } as const
const HEALTH_OPTIONS = ['all', ...HEALTH_LEVELS] as const
const VIEW_OPTIONS = [
  ['rows', LayoutList],
  ['table', Table2],
] as const

/**
 * 프로젝트 포트폴리오(012 FR-006): 단계 분포 띠·건강 묶음으로 거르고, 줄마다 건강·단계·다음 게이트·기간·수를 본다.
 * 기본은 주의가 필요한 순(진행 → 위험·주의·양호 → 가까운 게이트 기한 → 최근 활동). 표 보기로 바꿀 수 있다.
 */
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

  const pageSize = PAGE_SIZE[filters.view]
  const query = {
    ...(filters.division !== 'all' ? { division: filters.division as DivisionCode } : {}),
    ...(filters.status !== 'all' ? { status: filters.status } : {}),
    ...(filters.phase !== 'all' ? { phase: filters.phase } : {}),
    ...(filters.health !== 'all' ? { health: filters.health } : {}),
    ...(filters.sort !== 'health' ? { sort: filters.sort } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    page: filters.page,
    limit: pageSize,
  }
  const list = useQuery({
    queryKey: ['projects', query],
    placeholderData: keepPreviousData,
    queryFn: (): Promise<Page> => unwrap(api.GET('/api/v1/projects', { params: { query } })),
  })
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total > 0 ? (filters.page - 1) * pageSize + 1 : 0
  const to = Math.min(total, filters.page * pageSize)

  return (
    <div className="flex flex-col gap-4">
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
          options={STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : t(`status.${v}`) }))}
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

      <div className="overflow-hidden rounded-2xl border bg-background">
        {list.isPending ? <LoadingStatus label={t('loading')} /> : null}
        {list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : null}
        {!list.isPending && !list.error && items.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted">{t('empty')}</p>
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

/** 단계 분포 띠(눌러서 단계로 거름) + 건강 묶음(위험·주의·양호) */
function PortfolioPulse({
  facets,
  phase,
  health,
  onPhase,
  onHealth,
}: {
  facets: Page['facets'] | null
  phase: ProjectFilters['phase']
  health: ProjectFilters['health']
  onPhase: (phase: (typeof PROJECT_PHASES)[number]) => void
  onHealth: (health: ProjectFilters['health']) => void
}) {
  const t = useTranslations('projects')
  const counts = PROJECT_PHASES.map((p) => facets?.phase[p] ?? 0)
  const max = Math.max(1, ...counts)
  return (
    <section
      aria-label={t('pulse.title')}
      className="grid gap-4 rounded-2xl bg-surface px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-xs font-bold tracking-wide text-muted">{t('pulse.title')}</h2>
          {/* 단계를 고른 뒤 전체로 돌아가는 길: 막대를 다시 눌러도 풀리지만 눈에 보이는 단추를 둔다 */}
          {phase !== 'all' ? (
            <span className="m-rise inline-flex items-center gap-2 text-xs">
              <span className="font-bold text-brand">
                {t('pulse.filtering', { phase: t(`phase.${phase}`) })}
              </span>
              <button
                type="button"
                onClick={() => onPhase(phase)}
                className="inline-flex h-6 items-center gap-1 rounded-full bg-primary/10 px-2.5 font-bold text-primary hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X aria-hidden className="size-3" />
                {t('pulse.showAll')}
              </button>
            </span>
          ) : null}
        </div>
        <div role="group" aria-label={t('filter.phase')} className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {PROJECT_PHASES.map((p, i) => {
            const count = counts[i] ?? 0
            const on = phase === p
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => onPhase(p)}
                className={cn(
                  'group flex min-w-0 flex-col items-stretch gap-1.5 rounded-lg px-1 pt-1 pb-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  on ? 'bg-background shadow-[0_0_0_1px_var(--primary)]' : 'hover:bg-background',
                )}
              >
                <span aria-hidden className="flex h-10 items-end">
                  <span
                    className={cn(
                      'm-grow-y block w-full rounded-md',
                      count === 0
                        ? 'bg-surface-2'
                        : on
                          ? 'bg-primary'
                          : 'bg-primary/35 group-hover:bg-primary/60',
                    )}
                    style={{ height: `${count === 0 ? 8 : 22 + (count / max) * 78}%`, ...stagger(i) }}
                  />
                </span>
                <span className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-bold text-foreground">{t(`phase.${p}`)} </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {count}
                    <span className="sr-only">{t('pulse.unit')}</span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div role="radiogroup" aria-label={t('filter.health')} className="flex flex-wrap gap-1.5">
        {HEALTH_OPTIONS.map((level) => {
          const on = health === level
          const meta = level === 'all' ? null : HEALTH_META[level]
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onHealth(level)}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                on
                  ? 'bg-background text-foreground shadow-[0_0_0_1px_var(--primary)]'
                  : 'text-muted hover:bg-background hover:text-foreground',
              )}
            >
              {meta ? <span aria-hidden className={cn('size-2 rounded-full', meta.dot)} /> : null}
              {level === 'all' ? t('all') : t(`health.${level}`)}
              {level !== 'all' ? (
                <span className="font-mono text-xs tabular-nums">{facets?.health[level] ?? 0}</span>
              ) : null}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function ViewToggle({
  value,
  onChange,
}: {
  value: ProjectFilters['view']
  onChange: (view: ProjectFilters['view']) => void
}) {
  const t = useTranslations('projects.view')
  return (
    <div role="radiogroup" aria-label={t('label')} className="flex shrink-0 rounded-full bg-surface p-0.5">
      {VIEW_OPTIONS.map(([view, Icon]) => (
        <button
          key={view}
          type="button"
          role="radio"
          aria-checked={value === view}
          aria-label={t(view)}
          title={t(view)}
          onClick={() => onChange(view)}
          className={cn(
            'grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            value === view ? 'bg-background text-primary shadow-sm' : 'text-muted hover:text-foreground',
          )}
        >
          <Icon aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  )
}

const nameLink =
  'font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset'

function NextGate({ project }: { project: Item }) {
  const t = useTranslations('projects.row')
  const s = project.summary
  if (project.status === 'closed') return <span className="text-xs text-muted">—</span>
  if (!s.nextGate)
    return (
      <span className="text-xs text-muted">
        {s.gatesTotal > 0 && s.gatesPassed === s.gatesTotal ? t('allPassed') : t('noGate')}
      </span>
    )
  const days = s.nextGate.dueOn ? daysFrom(s.nextGate.dueOn) : null
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-xs font-bold text-foreground">{s.nextGate.name}</span>
      {days !== null ? (
        <DueText daysLeft={days} />
      ) : (
        <span className="text-[11px] text-muted">{t('unplanned')}</span>
      )}
    </span>
  )
}

function daysFrom(date: string): number {
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
}

function Counts({ project }: { project: Item }) {
  const t = useTranslations('projects.row')
  const c = project.summary.counts
  return (
    <span className="flex items-center gap-2.5 font-mono text-xs text-muted tabular-nums">
      <span className="sr-only">
        {t('counts', { adrs: c.adrs, reviews: c.reviews, assessments: c.assessments })}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <GitBranch className="size-3.5" />
        {c.adrs}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <ClipboardCheck className="size-3.5" />
        {c.reviews}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1">
        <ShieldCheck className="size-3.5" />
        {c.assessments}
      </span>
    </span>
  )
}

/** 포트폴리오 한 줄: 건강 → 이름·키·리드 → 단계 → 다음 게이트 → 기간 → 수. 이유는 이름 아래 한 줄 */
function PortfolioRow({ project: p, index }: { project: Item; index: number }) {
  const t = useTranslations('projects')
  const signal = useSignalText()
  const closed = p.status === 'closed'
  const signals = p.summary.health.signals
  return (
    <li
      className="m-fade-up relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 transition-colors hover:bg-surface sm:px-5 md:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] md:gap-x-5"
      style={stagger(Math.min(index, 8))}
    >
      <HealthDot level={p.summary.health.level} closed={closed} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <Link href={`/projects/${p.id}`} className={cn(nameLink, 'truncate text-sm')}>
          {p.name}
        </Link>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className="font-mono">
            {p.divisionName} / {p.code}
          </span>
          <span aria-hidden>·</span>
          <span className="truncate">
            {p.leadArchitect ? t('row.lead', { name: p.leadArchitect.name }) : t('row.noLead')}
          </span>
        </span>
        {signals.length > 0 && !closed ? (
          <span className="mt-0.5 flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-xs">
            {signals.slice(0, 3).map((s) => (
              <span
                key={s.key}
                className={cn('font-bold', s.level === 'risk' ? 'text-st-rejected' : 'text-st-needs')}
              >
                {signal(s)}
              </span>
            ))}
            {signals.length > 3 ? (
              <span className="text-muted">{t('row.more', { n: signals.length - 3 })}</span>
            ) : null}
          </span>
        ) : null}
      </div>
      <div className="md:hidden">{closed ? <ProjectStatusBadge status={p.status} /> : null}</div>
      <div className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-4 gap-y-2 md:contents">
        <span className="flex min-w-0 flex-col gap-1">
          <PhaseTrack phase={p.phase} closed={closed} />
        </span>
        <NextGate project={p} />
        <span className="flex min-w-24 flex-col gap-1">
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {p.endsOn ? t('row.until', { date: p.endsOn }) : t('openEnded')}
          </span>
          <PeriodBar pct={p.summary.period.elapsedPct} overrun={p.summary.period.overrun} />
        </span>
        <Counts project={p} />
      </div>
    </li>
  )
}

function PortfolioTable({ items }: { items: Item[] }) {
  const t = useTranslations('projects')
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-[13px]">
        <caption className="sr-only">{t('caption')}</caption>
        <thead className="border-b bg-surface text-left text-xs text-muted">
          <tr className="h-10">
            <th scope="col" className="w-14 px-4 font-medium">
              {t('col.health')}
            </th>
            <th scope="col" className="px-3 font-medium">
              {t('col.name')}
            </th>
            <th scope="col" className="w-36 px-3 font-medium">
              {t('col.phase')}
            </th>
            <th scope="col" className="w-32 px-3 font-medium">
              {t('col.nextGate')}
            </th>
            <th scope="col" className="w-48 px-3 font-medium">
              {t('col.period')}
            </th>
            <th scope="col" className="w-32 px-3 font-medium">
              {t('col.counts')}
            </th>
            <th scope="col" className="w-24 px-3 font-medium">
              {t('col.lead')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((p) => (
            <tr key={p.id} className="relative h-12 transition-colors hover:bg-surface">
              <td className="px-4">
                <span className="flex items-center gap-1.5">
                  <HealthDot level={p.summary.health.level} closed={p.status === 'closed'} />
                  {p.summary.health.signals.length > 0 && p.status !== 'closed' ? (
                    <span className="font-mono text-[11px] text-muted">
                      {p.summary.health.signals.length}
                    </span>
                  ) : null}
                </span>
              </td>
              <td className="max-w-0 px-3">
                <Link href={`/projects/${p.id}`} className={cn(nameLink, 'block truncate')}>
                  {p.name}
                </Link>
                <span className="block truncate font-mono text-[11px] text-muted">
                  {p.divisionName} / {p.code}
                </span>
              </td>
              <td className="px-3">
                <PhaseTrack phase={p.phase} closed={p.status === 'closed'} />
              </td>
              <td className="px-3">
                <NextGate project={p} />
              </td>
              <td className="px-3">
                <span className="font-mono text-xs tabular-nums">
                  {p.startsOn ?? '…'} – {p.endsOn ?? t('openEnded')}
                </span>
              </td>
              <td className="px-3">
                <Counts project={p} />
              </td>
              <td className="truncate px-3 text-xs">{p.leadArchitect?.name ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
