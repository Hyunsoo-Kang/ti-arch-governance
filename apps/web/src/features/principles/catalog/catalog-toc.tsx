'use client'

import { ChevronDown, ListFilter } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { Area } from '@/shared/lib/areas'
import { cn } from '@/shared/lib/cn'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { AREA_STYLE, Highlight, plainText, snippetAround } from '../principle-marks'
import { bodyText, type CatalogEntry, type TocGroup, twoDigits } from './catalog-model'

const CURRENT = '[aria-current="true"]'

export function CatalogToc({
  area,
  total,
  groups,
  entries,
  few,
  needle,
  selectedCode,
  position,
  open,
  onToggle,
  onPick,
  onStep,
  numberOf,
  scopeText,
}: {
  area: Area
  total: number
  groups: TocGroup[]
  entries: CatalogEntry[]
  few: boolean
  needle: string
  selectedCode: string | undefined
  position: number
  open: boolean
  onToggle: () => void
  onPick: (code: string) => void
  onStep: (delta: 1 | -1) => void
  numberOf: Map<string, number>
  scopeText: (scope: CatalogEntry['scope']) => string
}) {
  const t = useTranslations('principles.catalog')
  const listRef = useRef<HTMLOListElement>(null)
  const style = AREA_STYLE[area]
  const AreaIcon = style.icon
  const grouped = groups.length > 1

  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>(CURRENT)
    // 목차 상자 안에서만 굴린다(페이지 전체가 움직이지 않게)
    if (list && current && list.scrollHeight > list.clientHeight) {
      const top = current.offsetTop
      if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTo({ top: top - list.clientHeight / 2 + current.offsetHeight / 2 })
    }
  }, [selectedCode])

  const item = (p: CatalogEntry) => (
    <TocItem
      key={p.code}
      entry={p}
      n={numberOf.get(p.code) ?? 0}
      on={p.code === selectedCode}
      few={few}
      accent={style.text}
      needle={needle}
      showScope={!grouped}
      scopeText={scopeText}
      onPick={onPick}
    />
  )

  return (
    <nav
      aria-label={t('toc')}
      className={cn(
        'flex min-h-0 overflow-hidden rounded-2xl bg-surface',
        few ? 'flex-col gap-1 p-1.5 md:flex-row md:items-center md:gap-4' : 'flex-col',
      )}
    >
      <div
        className={cn('flex items-center gap-3', few ? 'px-2.5 pt-1.5 md:shrink-0 md:pt-0' : 'px-4 py-3.5')}
      >
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', style.tint, style.text)}>
          <AreaIcon aria-hidden strokeWidth={1.75} className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-foreground">{t(`area.${area}`)}</p>
          <p className="truncate text-xs text-muted">
            {t(`areaLead.${area}`)} · {t('tocCount', { count: total })}
          </p>
        </div>
        {few ? null : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="catalog-toc"
            onClick={onToggle}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-background px-3 text-xs font-semibold text-foreground shadow-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:hidden"
          >
            <ListFilter aria-hidden strokeWidth={1.75} className="size-3.5" />
            {t('toc')}
            <span className="font-mono text-muted tabular-nums">
              {position + 1}/{entries.length}
            </span>
            <ChevronDown
              aria-hidden
              className={cn(
                'size-3.5 transition-transform motion-reduce:transition-none',
                open && 'rotate-180',
              )}
            />
          </button>
        )}
      </div>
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
                open ? 'max-h-80 lg:max-h-none' : 'hidden lg:block',
              ),
        )}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          onStep(event.key === 'ArrowDown' ? 1 : -1)
          requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(CURRENT)?.focus())
        }}
      >
        <li aria-hidden className="contents">
          <SlidingMark
            selector={CURRENT}
            watch={`${area}:${selectedCode ?? ''}:${needle}:${open}:${grouped}`}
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
                <ol>{g.entries.map(item)}</ol>
              </li>
            ))
          : entries.map(item)}
      </ol>
    </nav>
  )
}

function TocItem({
  entry: p,
  n,
  on,
  few,
  accent,
  needle,
  showScope,
  scopeText,
  onPick,
}: {
  entry: CatalogEntry
  n: number
  on: boolean
  few: boolean
  accent: string
  needle: string
  showScope: boolean
  scopeText: (scope: CatalogEntry['scope']) => string
  onPick: (code: string) => void
}) {
  const t = useTranslations('principles.catalog')
  const ts = useTranslations('status')
  const nameHit = !needle || p.name.toLowerCase().includes(needle) || p.code.toLowerCase().includes(needle)
  const snippet = nameHit ? null : snippetAround(plainText(bodyText(p)), needle)
  return (
    <li className={few ? 'min-w-0' : undefined}>
      <button
        type="button"
        aria-current={on}
        onClick={() => onPick(p.code)}
        className={cn(
          'group/item relative z-10 flex w-full items-start gap-3 rounded-xl text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          few ? 'px-3.5 py-2.5' : 'px-3 py-2',
          !on && 'hover:bg-background/60',
        )}
      >
        <span
          className={cn(
            'w-6 shrink-0 pt-0.5 text-right font-mono text-[11px] tabular-nums transition-colors',
            on ? cn('font-bold', accent) : 'text-muted group-hover/item:text-foreground',
          )}
        >
          {twoDigits(n)}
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
          ) : showScope ? (
            <span className="mt-0.5 block truncate text-[11px] text-muted">{scopeText(p.scope)}</span>
          ) : null}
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
