'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowUpRight } from 'lucide-react'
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
import { NeedsReviewBadge } from '@/shared/ui/status-badge'

type Area = Schemas['CatalogAreaDto']
type ScopeCode = 'FIN' | 'AIR' | 'LOG' | 'MOB'

const anchor = (code: string) => `p-${code}`
const DETAIL_FIELDS = ['rationale', 'implications'] as const

function useScrollSpy(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  useEffect(() => {
    const first = ids[0] ? document.getElementById(ids[0]) : null
    const root = first?.closest<HTMLElement>('[role="region"]') ?? null
    if (!first) return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top)
          else visible.delete(entry.target.id)
        }
        const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0]
        if (top) setActive(top[0])
      },
      { root, rootMargin: '-88px 0px -55% 0px' },
    )
    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [ids])
  return active
}

export function CatalogReader({
  initial,
  initialDivision,
  divisions,
}: {
  initial: Area[]
  initialDivision: ScopeCode | 'all'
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
  useEffect(() => {
    first.current = false
    window.history.replaceState(
      null,
      '',
      division === 'all' ? '/principles/catalog' : `/principles/catalog?division=${division}`,
    )
  }, [division])

  const areas = (catalog.data ?? []).filter((a) => a.principles.length > 0)
  const names = Object.fromEntries(divisions.map((d) => [d.code, d.name]))
  const ids = areas.flatMap((a) => a.principles.map((p) => anchor(p.code)))
  const active = useScrollSpy(ids)
  const total = areas.reduce((n, a) => n + a.principles.length, 0)
  const scopeText = (scope: Area['principles'][number]['scope']) =>
    scope.kind === 'common' ? tf('scope.common') : (scope.codes ?? []).map((c) => names[c] ?? c).join(' · ')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <FilterSelect
          label={t('division')}
          value={division}
          options={[
            { value: 'all' as const, label: t('allDivisions') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={setDivision}
        />
        <span className="text-[13px] text-muted">{t('total', { count: total })}</span>
      </div>

      {areas.length === 0 ? (
        <p className="rounded-xl border px-4 py-16 text-center text-sm text-muted">{t('empty')}</p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[232px_minmax(0,1fr)]">
          <nav aria-label={t('toc')} className="hidden lg:block">
            <div className="sticky top-24 flex max-h-[calc(100dvh-8rem)] flex-col gap-5 overflow-y-auto pr-2">
              {areas.map((area) => (
                <div key={area.area}>
                  <p className="flex items-baseline justify-between px-2 text-xs font-medium text-muted">
                    <span>{t(`area.${area.area}`)}</span>
                    <span className="tabular-nums">{area.principles.length}</span>
                  </p>
                  <ol className="mt-1.5 flex flex-col">
                    {area.principles.map((p, i) => {
                      const on = active === anchor(p.code)
                      return (
                        <li key={p.code}>
                          <a
                            href={`#${anchor(p.code)}`}
                            aria-current={on ? 'location' : undefined}
                            className={cn(
                              'flex gap-2 rounded-md px-2 py-1.5 text-[13px] leading-5 transition-colors',
                              on
                                ? 'bg-surface-2 font-medium text-foreground'
                                : 'text-muted hover:text-foreground',
                            )}
                          >
                            <span className="w-5 shrink-0 text-right tabular-nums">{i + 1}</span>
                            <span className="line-clamp-2">{p.name}</span>
                          </a>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </nav>

          <div className="flex min-w-0 flex-col gap-14">
            {areas.map((area) => (
              <section key={area.area} aria-labelledby={`area-${area.area}`} className="max-w-3xl">
                <header className="border-b pb-4">
                  <p className="font-mono text-xs text-muted">{area.area}</p>
                  <h2
                    id={`area-${area.area}`}
                    className="mt-1 text-xl font-semibold tracking-tight text-foreground"
                  >
                    {t(`area.${area.area}`)}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {t(`areaLead.${area.area}`)} · {t('count', { count: area.principles.length })}
                  </p>
                </header>
                <ol className="divide-y">
                  {area.principles.map((p, i) => (
                    <li key={p.code} id={anchor(p.code)} className="scroll-mt-24 py-8">
                      <article className="grid gap-x-6 gap-y-3 sm:grid-cols-[40px_minmax(0,1fr)]">
                        <span aria-hidden className="pt-0.5 font-mono text-sm text-muted tabular-nums">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <div className="flex min-w-0 flex-col gap-4">
                          <div>
                            <h3 className="text-lg font-semibold tracking-tight text-foreground">{p.name}</h3>
                            <Markdown
                              source={p.statement}
                              className="mt-2 text-[15px] leading-7 text-foreground"
                            />
                          </div>
                          <div className="grid gap-5 md:grid-cols-2">
                            {DETAIL_FIELDS.map((field) => (
                              <div key={field}>
                                <h4 className="text-xs font-medium text-muted">
                                  {tf(`field.${field}.label`)}
                                </h4>
                                <Markdown
                                  source={p[field]}
                                  className="mt-1.5 text-sm leading-6 text-foreground/85"
                                />
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
                            <Citation citation={p.citation} copyText={`${p.citation} ${p.name}`} />
                            <span>{scopeText(p.scope)}</span>
                            <span>{t('approvedOn', { date: formatKstDate(p.approvedAt) })}</span>
                            {p.needsReview ? <NeedsReviewBadge /> : null}
                            <Link
                              href={`/principles/${p.code}`}
                              className="ml-auto inline-flex items-center gap-1 font-medium text-foreground/80 hover:text-foreground"
                            >
                              {t('open')}
                              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
