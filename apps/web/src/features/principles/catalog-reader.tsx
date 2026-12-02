'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import {
  ArrowUpRight,
  BookX,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lightbulb,
  ListFilter,
  Printer,
  Quote,
  Scale,
  Search,
} from 'lucide-react'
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
import {
  AREA_STYLE,
  AreaBadge,
  Highlight,
  linksIn,
  plainText,
  ScopeChips,
  snippetAround,
} from './principle-marks'
import { ActionableCompact, actionableText, LegacyBadge } from './actionable-body'

type Area = Schemas['CatalogAreaDto']
type Entry = Area['principles'][number]
type AreaCode = 'AA' | 'TA' | 'DA'
type ScopeCode = 'FIN' | 'AIR' | 'LOG' | 'MOB'
const AREAS: readonly AreaCode[] = ['AA', 'TA', 'DA']
const DETAIL_FIELDS = ['rationale', 'implications'] as const
const FIELD_ICONS = { rationale: Scale, implications: Lightbulb } as const
/** 영역 원칙이 이 수 이하면 옆 목차 대신 위쪽 가로 목차로 읽는다(빈 목차 칸이 생기지 않게) */
const FEW = 3

const EXTERNAL = /^https?:\/\//
const NEW_TAB = { target: '_blank', rel: 'noreferrer' } as const
const two = (n: number) => String(n).padStart(2, '0')

/** 본문 글(이전 형식 세 칸 또는 실행형 모든 구역) */
function bodyText(entry: Entry): string {
  return entry.actionable
    ? actionableText(entry.actionable)
    : [entry.statement, entry.rationale, entry.implications].join(' ')
}

function matches(entry: Entry, needle: string): boolean {
  if (!needle) return true
  return [entry.code, entry.name, bodyText(entry)].some((text) => text.toLowerCase().includes(needle))
}

/** 원칙마다 대표 기술 카테고리(첫 분류). 목록 API를 끝까지 넘겨 모은다 */
async function categoriesByCode(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (let page = 1; page <= 20; page++) {
    const data = await unwrap(api.GET('/api/v1/principles', { params: { query: { page, limit: 100 } } }))
    for (const item of data.items) {
      const term = item.terms.find((x) => x.scheme === 'tech_category')
      if (term) out[item.code] = term.label
    }
    if (page * data.limit >= data.total) break
  }
  return out
}

export function CatalogReader({
  initial,
  initialDivision,
  initialCode,
  divisions,
  canExport = false,
}: {
  initial: Area[]
  initialDivision: ScopeCode | 'all'
  initialCode: string | null
  divisions: { code: ScopeCode; name: string }[]
  canExport?: boolean
}) {
  const t = useTranslations('principles.catalog')
  const tf = useTranslations('principles.editor')
  const ts = useTranslations('status')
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
  const categories = useQuery({
    queryKey: ['principles', 'categories-by-code'],
    queryFn: categoriesByCode,
    staleTime: 60_000,
  })
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const allOf = (area: AreaCode) => catalog.data?.find((a) => a.area === area)?.principles ?? []
  const listOf = (area: AreaCode) => allOf(area).filter((p) => matches(p, needle))
  const [area, setArea] = useState<AreaCode>(
    () =>
      AREAS.find((a) => initialCode && listOf(a).some((p) => p.code === initialCode)) ??
      AREAS.find((a) => listOf(a).length > 0) ??
      'TA',
  )
  const [code, setCode] = useState<string | null>(initialCode)
  const [tocOpen, setTocOpen] = useState(false)
  const listRef = useRef<HTMLOListElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)

  const names = Object.fromEntries(divisions.map((d) => [d.code, d.name]))
  const scopeText = (scope: Entry['scope']) =>
    scope.kind === 'common' ? tf('scope.common') : (scope.codes ?? []).map((c) => names[c] ?? c).join(' · ')

  const all = allOf(area)
  // 카탈로그 번호는 검색과 무관하게 영역 안 순서로 고정(인용·인쇄본 번호와 같다)
  const numberOf = new Map(all.map((p, i) => [p.code, i + 1]))
  const filtered = listOf(area)
  // 목차 묶음: 기술 카테고리가 붙은 원칙이 있으면 카테고리별로 묶는다(없으면 카탈로그 순서 그대로)
  const byTerm = all.some((p) => categories.data?.[p.code])
  const keyOf = (p: Entry) => (byTerm ? (categories.data?.[p.code] ?? t('uncategorized')) : '')
  const groupMap = new Map<string, Entry[]>()
  for (const p of filtered) groupMap.set(keyOf(p), [...(groupMap.get(keyOf(p)) ?? []), p])
  const groups = [...groupMap].map(([label, list]) => ({ label, entries: list }))
  const grouped = groups.length > 1
  const entries = groups.flatMap((g) => g.entries)
  const few = all.length <= FEW

  const index = Math.max(
    0,
    entries.findIndex((p) => p.code === code),
  )
  const selected: Entry | undefined = entries[index]
  const prev = entries[index - 1]
  const next = entries[index + 1]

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
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current="true"]')
    // 목차 상자 안에서만 굴린다(페이지 전체가 움직이지 않게)
    if (list && current && list.scrollHeight > list.clientHeight) {
      const top = current.offsetTop
      if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTo({ top: top - list.clientHeight / 2 + current.offsetHeight / 2 })
    }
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

  const go = (to: number) => {
    const target = entries[Math.min(Math.max(to, 0), entries.length - 1)]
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

  const style = AREA_STYLE[area]
  const AreaIcon = style.icon

  const tocItem = (p: Entry) => {
    const on = p.code === selected?.code
    const n = numberOf.get(p.code) ?? 0
    const nameHit = !needle || p.name.toLowerCase().includes(needle) || p.code.toLowerCase().includes(needle)
    const snippet = nameHit ? null : snippetAround(plainText(bodyText(p)), needle)
    return (
      <li key={p.code} className={few ? 'min-w-0' : undefined}>
        <button
          type="button"
          aria-current={on}
          onClick={() => {
            setCode(p.code)
            setTocOpen(false)
          }}
          className={cn(
            'group/item relative z-10 flex w-full items-start gap-3 rounded-xl text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            few ? 'px-3.5 py-2.5' : 'px-3 py-2',
            !on && 'hover:bg-background/60',
          )}
        >
          <span
            className={cn(
              'w-6 shrink-0 pt-0.5 text-right font-mono text-[11px] tabular-nums transition-colors',
              on ? cn('font-bold', style.text) : 'text-muted group-hover/item:text-foreground',
            )}
          >
            {two(n)}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                'block text-[13px] leading-snug',
                few ? 'truncate' : 'line-clamp-2',
                on ? 'font-semibold text-foreground' : 'font-medium text-foreground/85',
              )}
            >
              <Highlight text={p.name} needle={needle} />
            </span>
            {snippet ? (
              <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">
                <span className="font-semibold">{t('matchIn')}</span> ·{' '}
                <Highlight text={snippet} needle={needle} />
              </span>
            ) : grouped ? null : (
              <span className="mt-0.5 block truncate text-[11px] text-muted">{scopeText(p.scope)}</span>
            )}
          </span>
          {p.needsReview ? (
            <span
              aria-hidden
              title={ts('needs_review')}
              className="mt-1.5 size-1.5 shrink-0 rounded-full bg-st-needs"
            />
          ) : null}
        </button>
      </li>
    )
  }

  const toc = (
    <ol
      id="catalog-toc"
      ref={listRef}
      aria-label={t('listLabel', { area: t(`area.${area}`) })}
      className={cn(
        'relative',
        few
          ? 'flex min-w-0 flex-1 flex-wrap gap-1.5'
          : cn(
              'min-h-0 flex-1 overflow-y-auto overscroll-contain p-2',
              tocOpen ? 'max-h-80 lg:max-h-none' : 'hidden lg:block',
            ),
      )}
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
          watch={`${area}:${selected?.code ?? ''}:${needle}:${tocOpen}:${grouped}`}
          className="rounded-xl bg-background shadow-sm"
        />
      </li>
      {grouped && !few
        ? groups.map((g) => (
            <li key={g.label} className="mt-3 first:mt-0">
              <h3 className="flex items-center gap-2 px-3 pb-1 text-[11px] font-bold tracking-wide text-muted">
                <span className="truncate">{g.label}</span>
                <span className="font-mono font-medium tabular-nums">{g.entries.length}</span>
              </h3>
              <ol>{g.entries.map(tocItem)}</ol>
            </li>
          ))
        : entries.map(tocItem)}
    </ol>
  )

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
        <span className="ml-auto hidden text-xs text-muted xl:inline">{t('keys')}</span>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-surface px-4 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-background text-muted shadow-sm">
            <BookX aria-hidden strokeWidth={1.5} className="size-5" />
          </span>
          <p className="text-sm text-muted">{needle ? t('noMatch', { q: q.trim() }) : t('empty')}</p>
        </div>
      ) : (
        <div
          className={cn(
            'grid min-h-0 flex-1 gap-4',
            few ? 'grid-rows-[auto_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(250px,310px)_minmax(0,1fr)]',
          )}
        >
          <nav
            aria-label={t('toc')}
            className={cn(
              'flex min-h-0 overflow-hidden rounded-2xl bg-surface',
              few ? 'flex-col gap-1 p-1.5 md:flex-row md:items-center md:gap-4' : 'flex-col',
            )}
          >
            <div
              className={cn(
                'flex items-center gap-3',
                few ? 'px-2.5 pt-1.5 md:shrink-0 md:pt-0' : 'px-4 py-3.5',
              )}
            >
              <span
                className={cn('grid size-9 shrink-0 place-items-center rounded-xl', style.tint, style.text)}
              >
                <AreaIcon aria-hidden strokeWidth={1.75} className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground">{t(`area.${area}`)}</p>
                <p className="truncate text-xs text-muted">
                  {t(`areaLead.${area}`)} · {t('tocCount', { count: all.length })}
                </p>
              </div>
              {few ? null : (
                <button
                  type="button"
                  aria-expanded={tocOpen}
                  aria-controls="catalog-toc"
                  onClick={() => setTocOpen((open) => !open)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-background px-3 text-xs font-semibold text-foreground shadow-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:hidden"
                >
                  <ListFilter aria-hidden strokeWidth={1.75} className="size-3.5" />
                  {t('toc')}
                  <span className="font-mono text-muted tabular-nums">
                    {index + 1}/{entries.length}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'size-3.5 transition-transform motion-reduce:transition-none',
                      tocOpen && 'rotate-180',
                    )}
                  />
                </button>
              )}
            </div>
            {toc}
          </nav>

          {selected ? (
            <div className="flex flex-col overflow-hidden rounded-2xl border bg-background shadow-card lg:min-h-0">
              <div ref={paneRef} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
                <article
                  key={selected.code}
                  aria-labelledby="catalog-selected"
                  className={cn(
                    'mx-auto flex w-full max-w-[52rem] flex-col px-5 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:px-8 lg:px-12 lg:py-11',
                    forward ? 'slide-in-from-right-4' : 'slide-in-from-left-4',
                  )}
                >
                  <header>
                    <div className="flex items-center gap-3 text-xs">
                      <AreaBadge area={area} />
                      <span className="font-mono font-semibold tracking-[0.2em] text-muted">
                        {t('no', { n: two(numberOf.get(selected.code) ?? index + 1) })}
                      </span>
                      <span aria-hidden className="h-px min-w-6 flex-1 bg-border" />
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                        <CalendarCheck2 aria-hidden strokeWidth={1.75} className="size-3.5" />
                        {t('approvedOn', { date: formatKstDate(selected.approvedAt) })}
                      </span>
                    </div>
                    <h2
                      id="catalog-selected"
                      className="mt-5 max-w-[20em] text-[1.75rem] leading-[1.25] font-black tracking-tight text-balance text-brand sm:text-[2.125rem]"
                    >
                      {selected.name}
                    </h2>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Citation
                        citation={selected.citation}
                        copyText={`${selected.citation} ${selected.name}`}
                      />
                      <ScopeChips scope={selected.scope} names={names} max={4} />
                      {selected.needsReview ? <NeedsReviewBadge /> : null}
                      {selected.actionable ? null : <LegacyBadge />}
                    </div>
                  </header>

                  <section
                    aria-labelledby="catalog-statement"
                    className="mt-8 rounded-2xl bg-sky/70 px-5 py-6 animate-in fade-in slide-in-from-bottom-2 fill-mode-both delay-75 duration-500 motion-reduce:animate-none sm:px-8 sm:py-7"
                  >
                    <h3
                      id="catalog-statement"
                      className="flex items-center gap-2 text-xs font-bold tracking-wide text-link"
                    >
                      <Quote aria-hidden strokeWidth={2} className="size-3.5 rotate-180" />
                      {selected.actionable ? tf('field.principle.label') : tf('field.statement.label')}
                    </h3>
                    <Markdown
                      source={selected.statement}
                      className="mt-3 text-[1.1875rem] leading-[1.7] font-medium tracking-[-0.01em] text-foreground sm:text-[1.3125rem]"
                    />
                  </section>

                  {selected.actionable ? (
                    <div className="mt-10 animate-in fade-in slide-in-from-bottom-2 fill-mode-both delay-150 duration-500 motion-reduce:animate-none">
                      <ActionableCompact body={selected.actionable} idPrefix="catalog" />
                    </div>
                  ) : (
                    <div className="mt-10 grid gap-9 xl:grid-cols-2 xl:gap-10">
                      {DETAIL_FIELDS.map((field, i) => {
                        const Icon = FIELD_ICONS[field]
                        return (
                          <section
                            key={field}
                            aria-labelledby={`catalog-${field}`}
                            style={{ animationDelay: `${160 + i * 90}ms` }}
                            className="min-w-0 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none"
                          >
                            <h3
                              id={`catalog-${field}`}
                              className="flex items-center gap-2.5 text-sm font-bold text-foreground"
                            >
                              <span className="grid size-8 place-items-center rounded-xl bg-link/10 text-link">
                                <Icon aria-hidden strokeWidth={1.75} className="size-4" />
                              </span>
                              {tf(`field.${field}.label`)}
                            </h3>
                            <Markdown
                              source={selected[field]}
                              className="mt-3 text-[15px] leading-7 text-foreground/90"
                            />
                          </section>
                        )
                      })}
                    </div>
                  )}

                  <Related entry={selected} area={area} canExport={canExport} />
                </article>
              </div>

              <div className="flex items-center gap-2 border-t px-2 py-2 sm:px-3">
                <button
                  type="button"
                  disabled={!prev}
                  onClick={() => go(index - 1)}
                  className={cn(navButton, 'justify-start text-left')}
                >
                  <ChevronLeft
                    aria-hidden
                    className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
                  />
                  <span className="min-w-0">
                    <span className="block text-[11px] text-muted">{t('prevOf')}</span>
                    {/* 이름은 목차 단추와 접근 이름이 겹치지 않게 낭독에서 뺀다 */}
                    <span
                      aria-hidden
                      className="hidden truncate text-[13px] font-semibold text-foreground sm:block"
                    >
                      {prev?.name ?? ''}
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 flex-col items-center gap-1 px-2">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {t('position', { current: index + 1, total: entries.length })}
                  </span>
                  <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className={cn(
                        'block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none',
                        style.fill,
                      )}
                      style={{ width: `${((index + 1) / entries.length) * 100}%` }}
                    />
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => go(index + 1)}
                  className={cn(navButton, 'justify-end text-right')}
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] text-muted">{t('nextOf')}</span>
                    <span
                      aria-hidden
                      className="hidden truncate text-[13px] font-semibold text-foreground sm:block"
                    >
                      {next?.name ?? ''}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

const navButton =
  'group flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-1.5 transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35'

/** 관련: 본문 속 참고 링크와 이 원칙에서 이어지는 곳(상세·같은 영역 목록·단독 인쇄) */
function Related({ entry, area, canExport }: { entry: Entry; area: AreaCode; canExport: boolean }) {
  const t = useTranslations('principles.catalog')
  const links = linksIn(entry.statement, entry.rationale, entry.implications)
  const item =
    'group inline-flex min-h-9 items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'
  return (
    <section
      aria-labelledby="catalog-related"
      className="mt-12 rounded-2xl bg-surface p-4 animate-in fade-in fill-mode-both delay-300 duration-500 motion-reduce:animate-none sm:p-5"
    >
      <h3 id="catalog-related" className="px-3 text-xs font-bold tracking-wide text-muted">
        {t('related')}
      </h3>
      {links.length > 0 ? (
        <div className="mt-2">
          <p className="px-3 pt-1 text-[11px] font-semibold text-muted">{t('links')}</p>
          <ul className="mt-1 flex flex-col">
            {links.map((link) => {
              const external = EXTERNAL.test(link.href)
              return (
                <li key={link.href}>
                  <a href={link.href} {...(external ? NEW_TAB : {})} className={cn(item, 'w-full text-link')}>
                    <ExternalLink aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0" />
                    <span className="truncate">{link.label}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
      <ul className="mt-2 flex flex-wrap gap-1">
        <li>
          <Link href={`/principles/${entry.code}`} className={item}>
            {t('open')}
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
          </Link>
        </li>
        <li>
          <Link href={`/principles?area=${area}`} className={item}>
            {t('sameArea')}
            <ArrowUpRight
              aria-hidden
              className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
          </Link>
        </li>
        {canExport ? (
          <li>
            <Link href={`/principles/${entry.code}/print`} className={item}>
              <Printer aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
              {t('printOne')}
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  )
}
