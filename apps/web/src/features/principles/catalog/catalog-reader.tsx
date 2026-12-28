'use client'

import { useScopeNames } from '@/shared/clients/queries'
import { Presentation, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { AREAS, type Area } from '@/shared/lib/areas'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Segment } from '@/shared/ui/segment'
import type { ScopeCode } from '../principle-filters'
import { AREA_STYLE } from '../principle-marks'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { useCatalog, useCategoriesByCode } from '../queries'
import { CatalogEntryView } from './catalog-entry'
import {
  type CatalogArea,
  type CatalogEntry,
  FEW_ENTRIES,
  groupByCategory,
  inProject,
  matches,
  projectOptionsOf,
  SEARCH_MAX,
} from './catalog-model'
import { CatalogPager } from './catalog-pager'
import { CatalogToc } from './catalog-toc'
import { useArrowPaging } from './use-arrow-paging'
import { routes } from '@/shared/lib/routes'
import { projectRefOf } from '@/shared/lib/project-ref'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'

export function CatalogReader({
  initial,
  initialDivision,
  initialCode,
  initialProject = 'all',
  divisions,
  canExport = false,
}: {
  initial: CatalogArea[]
  initialDivision: ScopeCode | 'all'
  initialCode: string | null
  /** 067 `부문/코드`, none(프로젝트 없음) 또는 all */
  initialProject?: string
  divisions: { code: ScopeCode; name: string }[]
  canExport?: boolean
}) {
  const t = useTranslations('principles.catalog')
  const tf = useTranslations('principles.editor')
  const [division, setDivision] = useState<ScopeCode | 'all'>(initialDivision)
  const first = useRef(true)
  const catalog = useCatalog(division, first.current ? initial : undefined)
  const categories = useCategoriesByCode()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const [project, setProject] = useState<string>(initialProject)
  const projects = projectOptionsOf(catalog.data ?? [])
  const pickedProject = projects.find((p) => projectRefOf(p) === project)
  const allOf = (area: Area) => catalog.data?.find((a) => a.area === area)?.principles ?? []
  const listOf = (area: Area) => allOf(area).filter((p) => matches(p, needle) && inProject(p, project))
  const filtered = Boolean(needle) || project !== 'all'
  const [area, setArea] = useState<Area>(
    () =>
      AREAS.find((a) => initialCode && listOf(a).some((p) => p.code === initialCode)) ??
      AREAS.find((a) => listOf(a).length > 0) ??
      'TA',
  )
  const [code, setCode] = useState<string | null>(initialCode)
  const [tocOpen, setTocOpen] = useState(false)
  const paneRef = useRef<HTMLDivElement>(null)

  const names = useScopeNames(Object.fromEntries(divisions.map((d) => [d.code, d.name])))
  const scopeOf = (scope: CatalogEntry['scope']) => scopeLabelOf(scope, names, tf('scope.common'))

  const all = allOf(area)
  // 카탈로그 번호는 검색과 무관하게 영역 안 순서로 고정(인용·인쇄본 번호와 같다)
  const numberOf = new Map(all.map((p, i) => [p.code, i + 1]))
  const groups = groupByCategory(all, listOf(area), categories.data, t('uncategorized'))
  const entries = groups.flatMap((g) => g.entries)
  const few = all.length <= FEW_ENTRIES

  const index = Math.max(
    0,
    entries.findIndex((p) => p.code === code),
  )
  const selected: CatalogEntry | undefined = entries[index]

  useEffect(() => {
    first.current = false
    window.history.replaceState(
      null,
      '',
      routes.principles.catalog({
        division: division !== 'all' ? division : undefined,
        project: project !== 'all' ? project : undefined,
        p: selected?.code,
      }),
    )
  }, [division, project, selected])

  useEffect(() => {
    paneRef.current?.scrollTo({ top: 0 })
  }, [selected?.code])

  useEffect(() => {
    if (!needle || listOf(area).length > 0) return
    const other = AREAS.find((a) => listOf(a).length > 0)
    if (other) setArea(other)
  }, [needle])

  // 앞으로 넘기면 오른쪽에서, 뒤로 넘기면 왼쪽에서 들어온다
  const last = useRef(index)
  const forward = index >= last.current
  useEffect(() => {
    last.current = index
  }, [index])

  const step = (delta: 1 | -1) => {
    const target = entries[Math.min(Math.max(index + delta, 0), entries.length - 1)]
    if (target) setCode(target.code)
  }
  useArrowPaging(step)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            size="sm"
            maxLength={SEARCH_MAX}
            value={q}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => {
              setQ(event.target.value)
              setCode(null)
            }}
          />
        </div>
        <Segment
          label={t('areaTabs')}
          options={AREAS}
          value={area}
          onChange={(value) => {
            setArea(value)
            setCode(null)
          }}
          text={(v) => t('areaTab', { area: v, count: listOf(v).length })}
        />
        <FilterSelect
          label={t('division')}
          value={division}
          options={[
            { value: 'all' as const, label: t('allDivisions') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={(value) => {
            setDivision(value)
            setCode(null)
          }}
        />
        {projects.length > 0 || project !== 'all' ? (
          <FilterSelect
            label={t('project')}
            value={project}
            options={[
              { value: 'all', label: t('allProjects') },
              ...projects.map((p) => ({ value: projectRefOf(p), label: p.name })),
              { value: 'none', label: t('noProject') },
            ]}
            onChange={(value) => {
              setProject(value)
              setCode(null)
            }}
          />
        ) : null}
        {pickedProject ? (
          <Link
            href={routes.proposals.detail(pickedProject.id)}
            className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            <Presentation aria-hidden className="size-3.5" />
            {t('openOutline')}
          </Link>
        ) : null}
        <span className="ml-auto hidden text-xs text-muted xl:inline">{t('keys')}</span>
      </div>

      {catalog.isError ? (
        <QueryError query={catalog} className="rounded-2xl bg-surface" />
      ) : entries.length === 0 ? (
        <EmptyState
          className="rounded-2xl bg-surface"
          variant={filtered ? 'filtered' : 'empty'}
          title={needle ? t('noMatch', { q: q.trim() }) : filtered ? t('noProjectMatch') : t('empty')}
          action={
            filtered ? (
              <ClearFiltersButton
                onClick={() => {
                  setQ('')
                  setProject('all')
                }}
              />
            ) : undefined
          }
        />
      ) : (
        <div
          className={cn(
            'grid min-h-0 flex-1 gap-4',
            few
              ? 'grid-rows-[auto_minmax(0,1fr)]'
              : 'lg:grid-cols-[minmax(220px,250px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(250px,310px)_minmax(0,1fr)]',
          )}
        >
          <CatalogToc
            area={area}
            total={all.length}
            groups={groups}
            entries={entries}
            few={few}
            needle={needle}
            selectedCode={selected?.code}
            position={index}
            open={tocOpen}
            onToggle={() => setTocOpen((open) => !open)}
            onPick={(next) => {
              setCode(next)
              setTocOpen(false)
            }}
            onStep={step}
            numberOf={numberOf}
            scopeText={scopeOf}
          />

          {selected ? (
            <div className="flex flex-col overflow-hidden rounded-2xl border bg-background shadow-card lg:min-h-0">
              <div ref={paneRef} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
                <CatalogEntryView
                  entry={selected}
                  area={area}
                  number={numberOf.get(selected.code) ?? index + 1}
                  forward={forward}
                  names={names}
                  canExport={canExport}
                />
              </div>
              <CatalogPager
                prev={entries[index - 1]}
                next={entries[index + 1]}
                index={index}
                total={entries.length}
                fill={AREA_STYLE[area].fill}
                onStep={step}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
