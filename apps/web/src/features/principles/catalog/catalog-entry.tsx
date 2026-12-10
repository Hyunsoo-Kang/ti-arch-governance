'use client'

import {
  ArrowUpRight,
  CalendarCheck2,
  ExternalLink,
  FolderKanban,
  Lightbulb,
  Printer,
  Scale,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { Area } from '@/shared/lib/areas'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Citation } from '@/shared/ui/citation'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { ActionableCompact, catalogColumn } from '../body/actionable-compact'
import { LegacyBadge } from '../body/legacy-body'
import { ScopeChips } from '@/shared/ui/scope-chips'
import { AreaBadge, linksIn } from '../principle-marks'
import { type CatalogEntry, twoDigits } from './catalog-model'
import { routes } from '@/shared/lib/routes'

const DETAIL_FIELDS = ['rationale', 'implications'] as const
const FIELD_ICONS = { rationale: Scale, implications: Lightbulb } as const
const EXTERNAL = /^https?:\/\//
const NEW_TAB = { target: '_blank', rel: 'noreferrer' } as const

const jump =
  'group inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-foreground/85 transition-colors hover:bg-surface hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'
const jumpArrow =
  'size-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none'

export function CatalogEntryView({
  entry: selected,
  area,
  number,
  forward,
  names,
  canExport,
}: {
  entry: CatalogEntry
  area: Area
  number: number
  forward: boolean
  names: Record<string, string>
  canExport: boolean
}) {
  const t = useTranslations('principles.catalog')
  const tf = useTranslations('principles.editor')
  return (
    <article
      key={selected.code}
      aria-labelledby="catalog-selected"
      className={cn(
        'mx-auto flex w-full max-w-[76rem] flex-col gap-5 px-5 py-6 animate-in fade-in duration-500 motion-reduce:animate-none sm:px-7 xl:h-full xl:gap-4 xl:py-5',
        forward ? 'slide-in-from-right-4' : 'slide-in-from-left-4',
      )}
    >
      <header className="flex shrink-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs">
          <AreaBadge area={area} />
          <span className="font-mono font-semibold tracking-[0.2em] text-muted">
            {t('no', { n: twoDigits(number) })}
          </span>
          <Citation citation={selected.citation} copyText={`${selected.citation} ${selected.name}`} />
          <ScopeChips scope={selected.scope} names={names} max={3} />
          {selected.project ? (
            <Link
              href={routes.projects.detail(selected.project.id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 font-bold text-foreground/85 transition-colors hover:text-link"
            >
              <FolderKanban aria-hidden strokeWidth={1.75} className="size-3.5" />
              <span className="sr-only">{t('projectChip')}</span>
              {selected.project.name}
            </Link>
          ) : null}
          {selected.needsReview ? <NeedsReviewBadge /> : null}
          {selected.actionable ? null : <LegacyBadge />}
          <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
            <CalendarCheck2 aria-hidden strokeWidth={1.75} className="size-3.5" />
            {t('approvedOn', { date: formatKstDate(selected.approvedAt) })}
          </span>
          <Jumps entry={selected} area={area} canExport={canExport} />
        </div>
        <h2
          id="catalog-selected"
          className="text-[1.5rem] leading-tight font-black tracking-tight text-balance text-brand sm:text-[1.75rem]"
        >
          {selected.name}
        </h2>
      </header>

      <section
        aria-labelledby="catalog-statement"
        className="flex shrink-0 flex-col gap-1.5 rounded-xl bg-sky/60 px-4 py-3 animate-in fade-in slide-in-from-bottom-1 fill-mode-both delay-75 duration-500 motion-reduce:animate-none sm:flex-row sm:items-baseline sm:gap-4 sm:px-5"
      >
        <h3
          id="catalog-statement"
          className="shrink-0 text-xs font-black tracking-[0.08em] whitespace-nowrap text-link sm:min-w-12"
        >
          {selected.actionable ? tf('field.principle.label') : tf('field.statement.label')}
        </h3>
        <Markdown
          source={selected.statement}
          className="min-w-0 text-[1.0625rem] leading-[1.6] font-semibold tracking-[-0.01em] text-foreground sm:text-[1.125rem]"
        />
      </section>

      <div className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both delay-150 duration-500 motion-reduce:animate-none xl:min-h-0 xl:flex-1">
        {selected.actionable ? (
          <ActionableCompact body={selected.actionable} idPrefix="catalog" />
        ) : (
          <div className="grid gap-8 lg:grid-cols-2 xl:h-full xl:gap-6">
            {DETAIL_FIELDS.map((field) => {
              const Icon = FIELD_ICONS[field]
              return (
                <section
                  key={field}
                  aria-labelledby={`catalog-${field}`}
                  tabIndex={0}
                  className={catalogColumn}
                >
                  <h3
                    id={`catalog-${field}`}
                    className="sticky top-0 z-10 flex items-center gap-2 bg-background pb-1 text-[13px] font-black text-brand"
                  >
                    <Icon aria-hidden strokeWidth={1.75} className="size-4 text-link" />
                    {tf(`field.${field}.label`)}
                    <span aria-hidden className="h-px min-w-4 flex-1 bg-border" />
                  </h3>
                  <Markdown source={selected[field]} className="text-[14px] leading-6 text-foreground/90" />
                </section>
              )
            })}
          </div>
        )}
      </div>

      <RefLinks entry={selected} />
    </article>
  )
}

function Jumps({ entry, area, canExport }: { entry: CatalogEntry; area: Area; canExport: boolean }) {
  const t = useTranslations('principles.catalog')
  return (
    <ul aria-label={t('related')} className="ml-auto flex flex-wrap items-center gap-0.5">
      <li>
        <Link href={routes.principles.detail(entry.code)} className={jump}>
          {t('open')}
          <ArrowUpRight aria-hidden className={jumpArrow} />
        </Link>
      </li>
      <li>
        <Link href={routes.principles.list({ area })} className={jump}>
          {t('sameArea')}
          <ArrowUpRight aria-hidden className={jumpArrow} />
        </Link>
      </li>
      {canExport ? (
        <li>
          <Link href={routes.principles.print(entry.code)} className={jump}>
            <Printer aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
            {t('printOne')}
          </Link>
        </li>
      ) : null}
    </ul>
  )
}

function RefLinks({ entry }: { entry: CatalogEntry }) {
  const t = useTranslations('principles.catalog')
  const links = linksIn(entry.statement, entry.rationale, entry.implications)
  if (links.length === 0) return null
  return (
    <section
      aria-labelledby="catalog-links"
      className="flex shrink-0 flex-wrap items-center gap-x-1 gap-y-1 border-t pt-3"
    >
      <h3 id="catalog-links" className="mr-1.5 text-[11px] font-bold tracking-wide text-muted">
        {t('links')}
      </h3>
      <ul className="contents">
        {links.map((link) => {
          const external = EXTERNAL.test(link.href)
          return (
            <li key={link.href} className="min-w-0">
              <a
                href={link.href}
                {...(external ? NEW_TAB : {})}
                className={cn(jump, 'max-w-72 text-link hover:text-link')}
              >
                <ExternalLink aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0" />
                <span className="truncate">{link.label}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
