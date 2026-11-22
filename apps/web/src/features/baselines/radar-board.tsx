'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, ArrowUpRight, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'
import type { ScopeCode } from '@/shared/review/scope-picker'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LEVEL_META, LEVELS, type Level, LevelBadge } from './level-badge'

type Radar = Schemas['RadarDto']
type Entry = Schemas['RadarEntryDto']
type Area = 'all' | 'AA' | 'TA' | 'DA'
type DivisionCode = ScopeCode

export interface RadarFilters {
  area: Area
  division: DivisionCode | 'all'
}

function daysUntil(date: string): number {
  const today = new Date(new Date().getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)
}

function matches(entry: Entry, needle: string): boolean {
  if (!needle) return true
  const key = needle.toLowerCase().replace(/[\s.-]+/g, '')
  return [entry.technology.name, ...entry.technology.aliases].some((name) =>
    name
      .toLowerCase()
      .replace(/[\s.-]+/g, '')
      .includes(key),
  )
}

function Chip({
  entry,
  dim,
  selected,
  onSelect,
}: {
  entry: Entry
  dim: boolean
  selected: boolean
  onSelect: () => void
}) {
  const t = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(
          'flex w-full flex-col items-start gap-0.5 rounded-lg border bg-background px-2.5 py-1.5 text-left transition',
          'hover:border-muted/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          dim && 'opacity-30',
          selected && 'border-primary ring-2 ring-primary/20',
          entry.conflict && 'border-st-rejected/50',
        )}
      >
        <span className="flex w-full items-center gap-1.5 text-[13px] font-medium">
          <span className="truncate">{entry.technology.name}</span>
          {entry.conflict ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-st-rejected">
              <AlertTriangle aria-hidden className="size-3" />
              {t('conflict')}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
          <span>{entry.versionLabel}</span>
          <span aria-hidden>·</span>
          <span className="font-mono">{entry.source.code}</span>
          {entry.level === 'sunset' && entry.sunsetOn ? (
            <span className={cn('font-medium', entry.sunsetPassed ? 'text-st-rejected' : 'text-st-needs')}>
              {entry.sunsetPassed ? t('sunsetPassed') : t('sunsetIn', { days: daysUntil(entry.sunsetOn) })}
            </span>
          ) : null}
        </span>
        {entry.overrides ? (
          <span className="text-[11px] text-muted">
            {t('override', { level: tl(entry.overrides.level) })}
          </span>
        ) : null}
      </button>
    </li>
  )
}

function Panel({
  entry,
  divisionNames,
  onClose,
}: {
  entry: Entry
  divisionNames: Record<string, string>
  onClose: () => void
}) {
  const t = useTranslations('baselines.radar.panel')
  const tr = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  const scope = entry.source.scope
    .map((d) => (d === 'COMMON' ? '전사 공통' : (divisionNames[d] ?? d)))
    .join(' · ')
  const rows: [string, React.ReactNode][] = [
    [t('level'), <LevelBadge key="level" level={entry.level} />],
    [t('version'), entry.versionLabel],
    ...(entry.sunsetOn ? ([[t('sunset'), entry.sunsetOn]] as [string, React.ReactNode][]) : []),
    [t('scope'), scope],
    ...(entry.overrides
      ? ([[t('overrides'), `${entry.overrides.citation} · ${tl(entry.overrides.level)}`]] as [
          string,
          React.ReactNode,
        ][])
      : []),
    ...(entry.conflictWith.length > 0
      ? ([[t('conflicts'), entry.conflictWith.join(', ')]] as [string, React.ReactNode][])
      : []),
  ]
  return (
    <aside
      aria-labelledby="radar-panel-title"
      className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 lg:sticky lg:top-20 lg:self-start"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="radar-panel-title" className="text-lg font-black text-brand">
            {entry.technology.name}
          </h2>
          {entry.technology.aliases.length > 0 ? (
            <p className="mt-0.5 text-xs text-muted">{entry.technology.aliases.join(', ')}</p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={t('close')}
          onClick={onClose}
          className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1 border-t pt-3 text-sm">
        <span className="text-xs text-muted">{t('source')}</span>
        <Link
          href={`/baselines/${entry.source.code}/v/${entry.source.versionNo}#item-${entry.source.itemNo}`}
          className="inline-flex items-center gap-1 font-medium text-link hover:underline"
        >
          {`${entry.source.code}@v${entry.source.versionNo} #${entry.source.itemNo} · ${entry.source.name}`}
          <ArrowUpRight aria-hidden className="size-3.5" />
        </Link>
        {entry.source.needsReview ? <span className="text-xs text-st-needs">{tr('needsReview')}</span> : null}
      </div>
    </aside>
  )
}

/** 기술 기준표(US4): 카테고리(행) × 채택 수준(열) */
export function RadarBoard({
  initial,
  divisions,
}: {
  initial: RadarFilters
  divisions: { code: DivisionCode; name: string }[]
}) {
  const t = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  const [filters, setFilters] = useState(initial)
  const [q, setQ] = useState('')
  const [conflictsOnly, setConflictsOnly] = useState(false)
  const [selected, setSelected] = useState<Entry | null>(null)
  const divisionNames = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  useEffect(() => {
    const search = new URLSearchParams()
    if (filters.area !== 'all') search.set('area', filters.area)
    if (filters.division !== 'all') search.set('division', filters.division)
    const query = search.toString()
    window.history.replaceState(null, '', query ? `/baselines/radar?${query}` : '/baselines/radar')
    setSelected(null)
  }, [filters])

  const radar = useQuery({
    queryKey: ['radar', filters],
    queryFn: (): Promise<Radar> =>
      unwrap(
        api.GET('/api/v1/baselines/radar', {
          params: {
            query: {
              ...(filters.area !== 'all' ? { area: filters.area } : {}),
              ...(filters.division !== 'all' ? { division: filters.division } : {}),
            },
          },
        }),
      ),
  })
  const needle = q.trim()
  const visible = (entry: Entry) => !conflictsOnly || entry.conflict
  const categories = (radar.data?.categories ?? []).filter((c) =>
    LEVELS.some((l) => c.cells[l].some(visible)),
  )
  const counts = Object.fromEntries(
    LEVELS.map((level) => [
      level,
      categories.reduce((sum, c) => sum + c.cells[level].filter(visible).length, 0),
    ]),
  ) as Record<Level, number>

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-64">
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            size="sm"
            maxLength={60}
            value={q}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => setQ(event.target.value)}
          />
        </div>
        <FilterSelect
          label={t('area')}
          value={filters.area}
          options={(['all', 'AA', 'TA', 'DA'] as const).map((v) => ({
            value: v,
            label: v === 'all' ? t('all') : v,
          }))}
          onChange={(area) => setFilters((f) => ({ ...f, area }))}
        />
        <FilterSelect
          label={t('division')}
          value={filters.division}
          options={[
            { value: 'all' as const, label: t('all') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={(division) => setFilters((f) => ({ ...f, division }))}
        />
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={conflictsOnly}
            onChange={(event) => setConflictsOnly(event.target.checked)}
          />
          {t('conflictsOnly')}
        </label>
      </div>

      <div className={cn('grid gap-4', selected && 'lg:grid-cols-[minmax(0,1fr)_320px]')}>
        <div className="overflow-x-auto rounded-xl border bg-background">
          <table className="w-full min-w-[960px] table-fixed border-collapse text-left">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="border-b bg-surface text-xs text-muted">
              <tr>
                <th scope="col" className="w-40 px-4 py-3 font-medium">
                  {t('category')}
                </th>
                {LEVELS.map((level) => {
                  const Icon = LEVEL_META[level].icon
                  return (
                    <th key={level} scope="col" className="px-3 py-3 font-medium">
                      <span className={cn('inline-flex items-center gap-1.5', LEVEL_META[level].tone)}>
                        <Icon aria-hidden className="size-3.5" />
                        {tl(level)}
                      </span>
                      <span className="ml-1.5 text-muted">{t('count', { count: counts[level] })}</span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y">
              {categories.map(({ category, cells }) => (
                <tr key={category.id} className="align-top">
                  <th scope="row" className="px-4 py-3 text-[13px] font-medium">
                    {category.label}
                  </th>
                  {LEVELS.map((level) => (
                    <td key={level} className="px-2 py-2">
                      <ul className="flex flex-col gap-1.5">
                        {cells[level].filter(visible).map((entry) => (
                          <Chip
                            key={`${entry.source.code}#${entry.source.itemNo}`}
                            entry={entry}
                            dim={!matches(entry, needle)}
                            selected={
                              selected?.source.code === entry.source.code &&
                              selected.source.itemNo === entry.source.itemNo
                            }
                            onSelect={() => setSelected(entry)}
                          />
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {radar.isPending ? null : categories.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-muted">{t('empty')}</p>
          ) : null}
        </div>
        {selected ? (
          <Panel entry={selected} divisionNames={divisionNames} onClose={() => setSelected(null)} />
        ) : null}
      </div>
    </div>
  )
}
