'use client'

import { ClientFilter } from '@/shared/clients/client-filter'
import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, ArrowUpRight, type LucideIcon, Radar, Search, Table2, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Fragment, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'
import type { ScopeCode } from '@/shared/review/scope-picker'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LEVEL_META, LEVELS, type BaselineLevel, LevelBadge } from '@/shared/ui/level-badge'
import { RelationList, SpecChips } from './relation-list'
import { TechnologyDecisionsLink, useTechnologyDecisionCounts } from './technology-decisions'
import { QueryError } from '@/shared/ui/query-error'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { daysFromKstToday } from '@/shared/lib/datetime'
import { AREAS } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'
import { baselineQueries } from './queries'
import { RADAR_VIEWS, type RadarFilters, radarQueryString, type RadarView } from './radar-filters'
import { IntelBadges } from '@/shared/ui/tech-intel-badges'
import { IntelSection } from './tech-intel'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { RadarChart, RadarLegend, usageAt } from './radar/radar-chart'
import { mergeByTechnology } from './radar/radar-items'
import { RadarSide } from './radar/radar-side'
import { UsageSection } from './radar/usage-section'

type Entry = Schemas['RadarEntryDto']
type Usage = Schemas['UsageTechnologyDto']

const VIEW_ICON: Record<RadarView, LucideIcon> = { table: Table2, radar: Radar }

function ViewToggle({ value, onChange }: { value: RadarView; onChange: (view: RadarView) => void }) {
  const t = useTranslations('baselines.radar.view')
  return (
    <div
      role="radiogroup"
      aria-label={t('label')}
      className="ml-auto flex shrink-0 rounded-full bg-surface p-0.5"
    >
      {RADAR_VIEWS.map((view) => {
        const Icon = VIEW_ICON[view]
        return (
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
        )
      })}
    </div>
  )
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

interface Group {
  key: string
  level: BaselineLevel
  technology: Entry['technology']
  versionLabel: string
  entries: Entry[]
}

/** 한 칸 안에서 같은 기술·버전 범위를 하나로 묶는다(여러 기준선이 같은 기준을 둘 때 카드가 반복되지 않게). */
function groupCell(level: BaselineLevel, entries: Entry[]): Group[] {
  const groups = new Map<string, Group>()
  for (const entry of entries) {
    const key = `${level}:${entry.technology.id}:${entry.versionLabel}`
    const group = groups.get(key) ?? {
      key,
      level,
      technology: entry.technology,
      versionLabel: entry.versionLabel,
      entries: [],
    }
    group.entries.push(entry)
    groups.set(key, group)
  }
  return [...groups.values()]
}

function Chip({
  group,
  dim,
  selected,
  related,
  usage,
  onSelect,
}: {
  group: Group
  /** 이 카드 수준에 해당하는 설치만 */
  usage: { systems: number; flagged: boolean } | undefined
  dim: boolean
  selected: boolean
  /** 고른 기술과 관계로 이어진 카드(스택 보기) */
  related: boolean
  onSelect: () => void
}) {
  const t = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  const conflict = group.entries.some((e) => e.conflict)
  const sunset = group.entries.find((e) => e.level === 'sunset' && e.sunsetOn)
  const override = group.entries.find((e) => e.overrides)?.overrides
  const [first, ...rest] = group.entries
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(
          'flex w-full flex-col items-start gap-0.5 rounded-lg border bg-background px-2.5 py-2 text-left shadow-[0_1px_0_rgb(0_0_0/0.03)] transition',
          'hover:-translate-y-px hover:border-muted/50 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          dim && 'opacity-30',
          selected && 'border-primary ring-2 ring-primary/20',
          related && !selected && 'border-primary/50 bg-sky/50 ring-2 ring-sky',
          conflict && 'border-st-rejected/50 bg-st-rejected/[0.03]',
        )}
      >
        <span className="flex w-full items-center gap-1.5 text-[13px] font-semibold">
          <span className="truncate">{group.technology.name}</span>
          {conflict ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-st-rejected">
              <AlertTriangle aria-hidden className="size-3" />
              {t('conflict')}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
          <span>{group.versionLabel}</span>
          <span aria-hidden>·</span>
          <span className="font-mono">{first?.source.code}</span>
          {rest.length > 0 ? (
            <>
              <span aria-hidden className="rounded-full bg-surface-2 px-1.5 font-medium">
                {t('more', { count: rest.length })}
              </span>
              <span className="sr-only">{rest.map((e) => e.source.code).join(', ')}</span>
            </>
          ) : null}
          {sunset?.sunsetOn ? (
            <span className={cn('font-medium', sunset.sunsetPassed ? 'text-st-rejected' : 'text-st-needs')}>
              {sunset.sunsetPassed
                ? t('sunsetPassed')
                : t('sunsetIn', { days: daysFromKstToday(sunset.sunsetOn) })}
            </span>
          ) : null}
        </span>
        {override ? (
          <span className="text-[11px] font-medium text-primary">
            {t('override', { level: tl(override.level) })}
          </span>
        ) : null}
        {first && first.specs.length > 0 ? (
          <SpecChips specs={first.specs} limit={2} className="mt-0.5" />
        ) : null}
        <IntelBadges intel={first?.intel ?? null} />
        {usage ? (
          <span className={cn('text-[11px] font-bold', usage.flagged ? 'text-st-rejected' : 'text-muted')}>
            {t('inUse', { n: usage.systems })}
          </span>
        ) : null}
      </button>
    </li>
  )
}

function Panel({
  group,
  siblings,
  onSelectGroup,
  usage,
  divisionNames,
  canManageIntel,
  onClose,
  onSelectTechnology,
}: {
  group: Group
  /** 같은 기술의 모든 카드(이 카드 포함) — 버전 사다리 */
  siblings: { id: string; g: Group }[]
  onSelectGroup: (id: string) => void
  usage: Usage | undefined
  divisionNames: Record<string, string>
  canManageIntel: boolean
  onClose: () => void
  onSelectTechnology: (technologyId: string) => void
}) {
  const t = useTranslations('baselines.radar.panel')
  const tr = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  const decisionCounts = useTechnologyDecisionCounts([group.technology.id])
  const tb = useTranslations('baselines.list')
  const scopeOf = (entry: Entry) =>
    [
      ...entry.source.scope.map((d) => (d === 'COMMON' ? tb('common') : (divisionNames[d] ?? d))),
      ...(entry.source.client ? [tr('clientSource')] : []),
    ].join(' · ')
  return (
    <aside
      aria-labelledby="radar-panel-title"
      className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 lg:sticky lg:top-20 lg:self-start"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="radar-panel-title" className="text-lg font-black text-brand">
            {group.technology.name}
          </h2>
          {group.technology.aliases.length > 0 ? (
            <p className="mt-0.5 text-xs text-muted">{group.technology.aliases.join(', ')}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            <LevelBadge level={group.level} />
            <span>{group.versionLabel}</span>
          </div>
          <RelationList
            relations={group.technology.relations}
            onSelect={onSelectTechnology}
            className="mt-2"
          />
          <TechnologyDecisionsLink
            technology={group.technology}
            count={decisionCounts[group.technology.id]}
            className="mt-2"
          />
        </div>
        <button
          type="button"
          aria-label={t('close')}
          onClick={onClose}
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <IntelSection
        intel={group.entries[0]?.intel ?? null}
        technologyId={group.technology.id}
        minVersionLabel={group.versionLabel}
        canManage={canManageIntel}
      />
      {siblings.length > 1 ? (
        <VersionLadder siblings={siblings} current={group} onSelect={onSelectGroup} />
      ) : null}
      <UsageSection usage={usage} />
      <div className="flex flex-col gap-2 border-t pt-3">
        <span className="text-xs text-muted">{t('sources', { count: group.entries.length })}</span>
        <ul className="flex flex-col gap-2">
          {group.entries.map((entry) => {
            const rows: [string, string][] = [
              [t('scope'), scopeOf(entry)],
              ...(entry.sunsetOn ? ([[t('sunset'), entry.sunsetOn]] as [string, string][]) : []),
              ...(entry.overrides
                ? ([[t('overrides'), `${entry.overrides.citation} · ${tl(entry.overrides.level)}`]] as [
                    string,
                    string,
                  ][])
                : []),
              ...(entry.conflictWith.length > 0
                ? ([[t('conflicts'), entry.conflictWith.join(', ')]] as [string, string][])
                : []),
            ]
            return (
              <li
                key={`${entry.source.code}#${entry.source.itemNo}`}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border bg-background p-3',
                  entry.conflict && 'border-st-rejected/40',
                )}
              >
                <Link
                  href={`${routes.baselines.version(entry.source.code, entry.source.versionNo)}#item-${entry.source.itemNo}`}
                  className="inline-flex items-start gap-1 text-sm font-medium text-link hover:underline"
                >
                  {`${entry.source.code}@v${entry.source.versionNo} #${entry.source.itemNo} · ${entry.source.name}`}
                  <ArrowUpRight aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                </Link>
                <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs">
                  {rows.map(([label, value]) => (
                    <div key={label} className="contents">
                      <dt className="text-muted">{label}</dt>
                      <dd className="min-w-0 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                {entry.specs.length > 0 ? <SpecChips specs={entry.specs} /> : null}
                {entry.source.needsReview ? (
                  <span className="text-xs text-st-needs">{tr('needsReview')}</span>
                ) : null}
              </li>
            )
          })}
        </ul>
      </div>
    </aside>
  )
}

export function RadarBoard({
  initial,
  initialView = 'table',
  divisions,
  canManageIntel = false,
}: {
  initial: RadarFilters
  initialView?: RadarView
  divisions: { code: ScopeCode; name: string }[]
  /** 043 동향 출처를 고칠 수 있음(관리자) */
  canManageIntel?: boolean
}) {
  const t = useTranslations('baselines.radar')
  const tl = useTranslations('baselines.levels')
  const te = useTranslations('emptyState')
  const [filters, setFilters] = useState(initial)
  const [q, setQ] = useState('')
  const [conflictsOnly, setConflictsOnly] = useState(false)
  const filtered = filters.area !== 'all' || filters.division !== 'all' || !!filters.clientId || conflictsOnly
  const [selected, setSelected] = useState<string | null>(null)
  const [view, setView] = useState<RadarView>(initialView)
  const divisionNames = Object.fromEntries(divisions.map((d) => [d.code, d.name]))

  useEffect(() => {
    setSelected(null)
  }, [filters])
  useEffect(() => {
    window.history.replaceState(null, '', routes.baselines.radar(radarQueryString(filters, view)))
  }, [filters, view])

  const radar = useQuery(baselineQueries.radar(filters))
  // 049 시스템 서버 구성에 깔린 기술 — 표의 카드와 레이더 점 크기, 패널의 쓰는 시스템
  const stackUsage = useQuery(baselineQueries.stackUsage(filters.division))
  const usage = new Map((stackUsage.data?.technologies ?? []).map((u) => [u.technology.id, u]))
  const needle = q.trim()
  const visible = (entry: Entry) => !conflictsOnly || entry.conflict
  const categories = (radar.data?.categories ?? []).filter((c) =>
    LEVELS.some((l) => c.cells[l].some(visible)),
  )
  const counts = Object.fromEntries(
    LEVELS.map((level) => [
      level,
      categories.reduce((sum, c) => sum + groupCell(level, c.cells[level].filter(visible)).length, 0),
    ]),
  ) as Record<BaselineLevel, number>

  const allGroups = categories.flatMap((c) =>
    LEVELS.flatMap((l) =>
      groupCell(l, c.cells[l].filter(visible)).map((g) => ({ id: `${c.category.id}:${g.key}`, g })),
    ),
  )
  const selectedGroup = selected ? (allGroups.find((x) => x.id === selected)?.g ?? null) : null
  const relatedIds = new Set(selectedGroup?.technology.relations.map((r) => r.technology.id) ?? [])
  // 049 레이더는 기술마다 점 하나 — 버전·기준선·소분류로 나뉜 카드를 묶는다
  const radarItems = mergeByTechnology(
    categories.flatMap((c) =>
      LEVELS.flatMap((l) =>
        groupCell(l, c.cells[l].filter(visible)).map((g) => ({
          groupId: `${c.category.id}:${g.key}`,
          technologyId: g.technology.id,
          name: g.technology.name,
          versionLabel: g.versionLabel,
          level: l,
          sector: c.category.parent?.label ?? c.category.label,
          conflict: g.entries.some((e) => e.conflict),
        })),
      ),
    ),
  )
  const radarItemOf = new Map(radarItems.map((i) => [i.id, i]))
  const selectTechnology = (technologyId: string) => {
    const item = radarItemOf.get(technologyId)
    if (item) setSelected(item.groupId)
  }
  // 같은 기술의 다른 규칙(버전 사다리) — 패널에서 오간다
  const siblings = selectedGroup
    ? allGroups.filter((x) => x.g.technology.id === selectedGroup.technology.id)
    : []
  const onRadar = new Set(radarItems.map((i) => i.technologyId))
  const offBaseline = [...usage.values()].filter((u) => !onRadar.has(u.technology.id))
  const groupOf = new Map(allGroups.map((x) => [x.id, x.g]))

  return (
    <div className="flex flex-1 flex-col gap-4">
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
          options={(['all', ...AREAS] as const).map((v) => ({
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
          onChange={(division) => setFilters((f) => ({ ...f, division, clientId: null }))}
        />
        <ClientFilter
          value={filters.clientId ?? null}
          division={filters.division}
          onChange={(clientId) => setFilters((f) => ({ ...f, clientId }))}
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
        <ViewToggle value={view} onChange={setView} />
      </div>

      {/* 비어도 화면 아래까지 — 다른 목록 화면처럼 상자가 남은 높이를 채운다 */}
      <div className={cn('grid flex-1 gap-4', selectedGroup && 'lg:grid-cols-[minmax(0,1fr)_340px]')}>
        <div className="flex flex-col overflow-x-auto rounded-xl border bg-background">
          {view === 'radar' && categories.length > 0 ? (
            <div className="@container flex flex-col gap-4 p-4 sm:p-6">
              <RadarLegend />
              {/* 넓으면 레이더 옆에, 좁으면 아래에 — 패널이 열려도 상자 너비로 정한다 */}
              <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_17rem] @4xl:items-center">
                <RadarChart
                  items={radarItems}
                  usage={usage}
                  selected={selectedGroup?.technology.id ?? null}
                  dim={(item) =>
                    !item.rules.some((r) =>
                      (groupOf.get(r.groupId)?.entries ?? []).some((e) => matches(e, needle)),
                    )
                  }
                  onSelect={selectTechnology}
                />
                <RadarSide
                  items={radarItems}
                  usage={usage}
                  offBaseline={offBaseline}
                  selected={selectedGroup?.technology.id ?? null}
                  onSelect={selectTechnology}
                />
              </div>
            </div>
          ) : null}
          <table
            className={cn(
              'w-full min-w-[960px] table-fixed border-collapse text-left',
              view === 'radar' && categories.length > 0 && 'hidden',
            )}
          >
            <caption className="sr-only">{t('title')}</caption>
            <thead className="border-b bg-surface text-xs text-muted">
              <tr>
                <th scope="col" className="w-40 px-4 py-3 align-bottom font-medium">
                  {t('category')}
                </th>
                {LEVELS.map((level) => {
                  const Icon = LEVEL_META[level].icon
                  return (
                    <th key={level} scope="col" className="px-2 pt-2 pb-2.5 font-medium">
                      <span className="flex items-center justify-between gap-2 px-1">
                        <span
                          className={cn('inline-flex items-center gap-1.5 font-bold', LEVEL_META[level].tone)}
                        >
                          <Icon aria-hidden className="size-3.5" />
                          {tl(level)}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-foreground tabular-nums',
                            LEVEL_META[level].tint,
                          )}
                        >
                          {t('count', { count: counts[level] })}
                        </span>
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y">
              {categories.map(({ category, cells }, index) => (
                <Fragment key={category.id}>
                  {category.parent && category.parent.id !== categories[index - 1]?.category.parent?.id ? (
                    <tr className="bg-surface/70">
                      <th
                        scope="rowgroup"
                        colSpan={LEVELS.length + 1}
                        className="px-4 py-2 text-left text-xs font-black tracking-wide text-brand"
                      >
                        {category.parent.label}
                      </th>
                    </tr>
                  ) : null}
                  <tr className="align-top">
                    <th scope="row" className="px-4 py-3 pl-6 text-[13px] font-bold text-foreground/85">
                      {category.label}
                    </th>
                    {LEVELS.map((level) => {
                      const groups = groupCell(level, cells[level].filter(visible))
                      return (
                        <td key={level} className="px-2 py-2">
                          {groups.length === 0 ? (
                            <span className="block py-2 text-center text-xs text-muted/40">
                              <span aria-hidden>—</span>
                              <span className="sr-only">{t('emptyCell')}</span>
                            </span>
                          ) : (
                            <ul className="flex flex-col gap-1.5">
                              {groups.map((group) => (
                                <Chip
                                  key={group.key}
                                  group={group}
                                  dim={!group.entries.some((e) => matches(e, needle))}
                                  selected={selected === `${category.id}:${group.key}`}
                                  related={relatedIds.has(group.technology.id)}
                                  usage={usageAt(usage.get(group.technology.id), group.level)}
                                  onSelect={() => setSelected(`${category.id}:${group.key}`)}
                                />
                              ))}
                            </ul>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          {radar.isError ? (
            <QueryError query={radar} className="w-full" />
          ) : radar.isPending ? (
            <div className="flex w-full flex-col divide-y">
              <LoadingStatus />
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  aria-hidden
                  className="grid grid-cols-[10rem_repeat(5,minmax(0,1fr))] gap-2 px-2 py-3"
                >
                  <Skeleton className="mx-2 mt-1 h-3 w-24" />
                  {[0, 1, 2, 3, 4].map((col) => (
                    <div key={col} className="flex flex-col gap-1.5">
                      {(row + col) % 3 !== 2 ? <Skeleton className="h-12 w-full rounded-lg" /> : null}
                      {(row + col) % 2 === 0 ? (
                        <Skeleton className="h-12 w-full rounded-lg opacity-70" />
                      ) : null}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              variant={filtered ? 'filtered' : 'empty'}
              title={t('empty')}
              hint={filtered ? te('filteredHint') : t('emptyHint')}
              action={
                filtered ? (
                  <ClearFiltersButton
                    onClick={() => {
                      setConflictsOnly(false)
                      setFilters({ area: 'all', division: 'all', clientId: null })
                    }}
                  />
                ) : undefined
              }
            />
          ) : null}
        </div>
        {selectedGroup ? (
          <Panel
            group={selectedGroup}
            siblings={siblings}
            onSelectGroup={setSelected}
            usage={usage.get(selectedGroup.technology.id)}
            divisionNames={divisionNames}
            canManageIntel={canManageIntel}
            onClose={() => setSelected(null)}
            onSelectTechnology={(technologyId) => {
              const next = allGroups.find((x) => x.g.technology.id === technologyId)
              if (next) setSelected(next.id)
            }}
          />
        ) : null}
      </div>
    </div>
  )
}

/** 같은 기술의 버전·기준선별 수준(가장 권하는 것부터). 누르면 그 카드로 패널이 바뀐다 */
function VersionLadder({
  siblings,
  current,
  onSelect,
}: {
  siblings: { id: string; g: Group }[]
  current: Group
  onSelect: (id: string) => void
}) {
  const t = useTranslations('baselines.radar.panel')
  const sorted = [...siblings].sort((a, b) => LEVELS.indexOf(a.g.level) - LEVELS.indexOf(b.g.level))
  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <span className="text-xs text-muted">{t('ladder', { count: siblings.length })}</span>
      <ul className="flex flex-col gap-1">
        {sorted.map(({ id, g }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={g === current}
              onClick={() => onSelect(id)}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                g === current && 'bg-background',
              )}
            >
              <LevelBadge level={g.level} />
              <span className="min-w-0 flex-1 truncate font-bold">{g.versionLabel}</span>
              <span className="font-mono text-[11px] text-muted">{g.entries[0]?.source.code}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
