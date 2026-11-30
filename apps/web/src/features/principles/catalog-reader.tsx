'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, ChevronLeft, ChevronRight, Lightbulb, Quote, Scale, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Citation } from '@/shared/ui/citation'
import { FilterSelect } from '@/shared/ui/filter-select'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Segment } from '@/shared/ui/segment'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'

type Area = Schemas['CatalogAreaDto']
type Entry = Area['principles'][number]
type AreaCode = 'AA' | 'TA' | 'DA'
type ScopeCode = 'FIN' | 'AIR' | 'LOG' | 'MOB'
const AREAS: readonly AreaCode[] = ['AA', 'TA', 'DA']
const DETAIL_FIELDS = ['rationale', 'implications'] as const
const FIELD_ICONS = { rationale: Scale, implications: Lightbulb } as const

function matches(entry: Entry, needle: string): boolean {
  if (!needle) return true
  return [entry.code, entry.name, entry.statement, entry.rationale, entry.implications].some((text) =>
    text.toLowerCase().includes(needle),
  )
}
const navButton =
  'inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-bold text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30'

export function CatalogReader({
  initial,
  initialDivision,
  initialCode,
  divisions,
}: {
  initial: Area[]
  initialDivision: ScopeCode | 'all'
  initialCode: string | null
  divisions: { code: ScopeCode; name: string }[]
}) {
  const t = useTranslations('principles.catalog')
  const tf = useTranslations('principles.editor')
  const [division, setDivision] = useState<ScopeCode | 'all'>(initialDivision)
  const first = useRef(true)
  const catalog = useQuery({
    queryKey: ['catalog', division],
    initialData: first.current ? initial : undefined,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/principles/catalog', {
          params: { query: division === 'all' ? {} : { division } },
        }),
      ),
  })
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const listOf = (area: AreaCode) =>
    (catalog.data?.find((a) => a.area === area)?.principles ?? []).filter((p) => matches(p, needle))
  const [area, setArea] = useState<AreaCode>(
    () =>
      AREAS.find((a) => initialCode && listOf(a).some((p) => p.code === initialCode)) ??
      AREAS.find((a) => listOf(a).length > 0) ??
      'TA',
  )
  const [code, setCode] = useState<string | null>(initialCode)
  const listRef = useRef<HTMLOListElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)

  const entries = listOf(area)
  const index = Math.max(
    0,
    entries.findIndex((p) => p.code === code),
  )
  const selected: Entry | undefined = entries[index]
  const names = Object.fromEntries(divisions.map((d) => [d.code, d.name]))
  const scopeText = (scope: Entry['scope']) =>
    scope.kind === 'common' ? tf('scope.common') : (scope.codes ?? []).map((c) => names[c] ?? c).join(' · ')

  useEffect(() => {
    first.current = false
    const search = new URLSearchParams()
    if (division !== 'all') search.set('division', division)
    if (selected) search.set('p', selected.code)
    const query = search.toString()
    window.history.replaceState(null, '', query ? `/principles/catalog?${query}` : '/principles/catalog')
  }, [division, selected])

  useEffect(() => {
    paneRef.current?.scrollTo({ top: 0 })
    listRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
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

  const go = (next: number) => {
    const target = entries[Math.min(Math.max(next, 0), entries.length - 1)]
    if (target) setCode(target.code)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="radiogroup"]')) return
      event.preventDefault()
      go(index + (event.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            size="sm"
            maxLength={100}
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
          onChange={(next) => {
            setArea(next)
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
          onChange={(next) => {
            setDivision(next)
            setCode(null)
          }}
        />
        <span className="text-[13px] text-muted">{t(`area.${area}`)}</span>
      </div>

      <div className="grid overflow-hidden rounded-2xl border bg-surface shadow-card lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(260px,340px)_minmax(0,1fr)]">
        {entries.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-muted lg:col-span-2">
            {needle ? t('noMatch', { q: q.trim() }) : t('empty')}
          </p>
        ) : (
          <>
            <ol
              ref={listRef}
              aria-label={t('listLabel', { area: t(`area.${area}`) })}
              className="relative max-h-80 overflow-y-auto border-b p-2 lg:max-h-none lg:border-r lg:border-b-0"
              onKeyDown={(event) => {
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
                event.preventDefault()
                go(index + (event.key === 'ArrowDown' ? 1 : -1))
                requestAnimationFrame(() =>
                  listRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus(),
                )
              }}
            >
              <li aria-hidden className="contents">
                <SlidingMark
                  selector='[aria-current="true"]'
                  watch={`${area}:${selected?.code ?? ''}:${needle}`}
                  className="rounded-xl bg-background shadow-sm"
                />
              </li>
              {entries.map((p, i) => {
                const on = i === index
                return (
                  <li key={p.code}>
                    <button
                      type="button"
                      aria-current={on}
                      onClick={() => setCode(p.code)}
                      className={cn(
                        'group/item relative z-10 flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                        !on && 'hover:bg-background/50',
                      )}
                    >
                      <span
                        className={cn(
                          'w-6 shrink-0 pt-px text-right font-mono text-xs tabular-nums transition-[color,transform] duration-300',
                          on
                            ? 'scale-110 font-bold text-link'
                            : 'text-muted group-hover/item:text-foreground',
                        )}
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            'block truncate text-sm',
                            on ? 'font-semibold text-foreground' : 'font-medium text-foreground/85',
                          )}
                        >
                          {p.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{scopeText(p.scope)}</span>
                      </span>
                      {p.needsReview ? (
                        <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-st-needs" />
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ol>

            {selected ? (
              <div className="flex min-h-0 flex-col bg-background">
                <div ref={paneRef} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-link/10 blur-3xl"
                  />
                  <span
                    key={`no-${selected.code}`}
                    aria-hidden
                    className="pointer-events-none absolute top-2 right-4 font-mono text-[9rem] leading-none font-black tracking-tighter text-transparent tabular-nums select-none [-webkit-text-stroke:1.5px_var(--color-border)] animate-in fade-in slide-in-from-bottom-8 duration-700 lg:right-8 lg:text-[13rem]"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <article
                    key={selected.code}
                    aria-labelledby="catalog-selected"
                    className={cn(
                      'relative flex w-full flex-col gap-8 px-6 py-8 animate-in fade-in duration-500 lg:px-12 lg:py-12 2xl:px-16',
                      forward ? 'slide-in-from-right-6' : 'slide-in-from-left-6',
                    )}
                  >
                    <header className="flex flex-col gap-4">
                      <p className="font-mono text-[11px] font-bold tracking-[0.3em] text-link">
                        {t('eyebrowOf', { area, n: String(index + 1).padStart(2, '0') })}
                      </p>
                      <h2
                        id="catalog-selected"
                        className="max-w-[18em] text-3xl font-black tracking-tight text-balance text-brand lg:text-4xl"
                      >
                        {selected.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <Citation
                          citation={selected.citation}
                          copyText={`${selected.citation} ${selected.name}`}
                        />
                        <span className="rounded-full bg-surface px-2.5 py-1 font-semibold">
                          {scopeText(selected.scope)}
                        </span>
                        <span>{t('approvedOn', { date: formatKstDate(selected.approvedAt) })}</span>
                        {selected.needsReview ? <NeedsReviewBadge /> : null}
                      </div>
                    </header>
                    <figure
                      aria-label={tf('field.statement.label')}
                      className="relative overflow-hidden rounded-2xl border bg-surface px-7 py-6 shadow-sm animate-in fade-in slide-in-from-bottom-3 fill-mode-both delay-100 duration-500"
                    >
                      <Quote
                        aria-hidden
                        strokeWidth={1.25}
                        className="absolute -top-1 right-3 size-20 rotate-180 text-link/10"
                      />
                      <figcaption className="text-[11px] font-bold tracking-wider text-muted">
                        {tf('field.statement.label')}
                      </figcaption>
                      <Markdown
                        source={selected.statement}
                        className="relative mt-2 text-lg leading-8 font-semibold text-foreground"
                      />
                    </figure>
                    <div className="grid gap-4 md:grid-cols-2">
                      {DETAIL_FIELDS.map((field, i) => {
                        const Icon = FIELD_ICONS[field]
                        return (
                          <section
                            key={field}
                            style={{ animationDelay: `${250 + i * 120}ms` }}
                            className="group rounded-2xl border border-transparent p-5 transition-colors animate-in fade-in slide-in-from-bottom-3 fill-mode-both duration-500 hover:border-border hover:bg-surface/60"
                          >
                            <h3 className="flex items-center gap-2 text-xs font-bold text-muted">
                              <span className="grid size-7 place-items-center rounded-lg bg-link/10 text-link transition-transform group-hover:-rotate-6">
                                <Icon aria-hidden strokeWidth={1.75} className="size-3.5" />
                              </span>
                              {tf(`field.${field}.label`)}
                            </h3>
                            <Markdown source={selected[field]} className="mt-3 text-sm leading-7" />
                          </section>
                        )
                      })}
                    </div>
                  </article>
                </div>
                <div aria-hidden className="h-0.5 bg-border/60">
                  <div
                    className="h-full bg-gradient-to-r from-link to-sky-300 transition-[width] duration-500 ease-out"
                    style={{ width: `${((index + 1) / entries.length) * 100}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-6">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => go(index - 1)}
                    className={navButton}
                  >
                    <ChevronLeft aria-hidden className="size-4" />
                    {t('prev')}
                  </button>
                  <span className="text-xs text-muted tabular-nums">
                    {t('position', { current: index + 1, total: entries.length })}
                  </span>
                  <div className="flex items-center gap-1">
                    <Link href={`/principles/${selected.code}`} className={navButton}>
                      {t('open')}
                      <ArrowUpRight aria-hidden className="size-3.5" />
                    </Link>
                    <button
                      type="button"
                      disabled={index === entries.length - 1}
                      onClick={() => go(index + 1)}
                      className={navButton}
                    >
                      {t('next')}
                      <ChevronRight aria-hidden className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
