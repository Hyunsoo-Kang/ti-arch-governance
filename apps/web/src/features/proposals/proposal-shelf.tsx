'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { ListFooter } from '@/shared/ui/list-footer'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ProposalStrip, stripCounts } from '@/shared/ui/proposal-strip'
import { QueryError } from '@/shared/ui/query-error'
import { stagger } from '@/shared/ui/record'
import { LoadingStatus } from '@/shared/ui/skeleton'

type Summary = Schemas['ProposalSummaryDto']

const LIMIT = 10
const DEBOUNCE_MS = 250

function useShelf(started: boolean, q: string, page: number) {
  return useQuery({
    queryKey: ['proposal-shelf', { started, q, page }] as const,
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/project-proposals', {
          params: { query: { started, page, limit: LIMIT, ...(q ? { q } : {}) } },
        }),
      ),
  })
}

/** 072 제안서 목록: 시작한 제안서는 장표 묶음으로 진행을 보이고, 아직 없는 프로젝트는 아래에 모은다 */
export function ProposalShelf() {
  const t = useTranslations('proposals.shelf')
  const te = useTranslations('emptyState')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [waitingPage, setWaitingPage] = useState(1)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(text.trim())
      setPage(1)
      setWaitingPage(1)
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [text])
  const started = useShelf(true, q, page)
  const waiting = useShelf(false, q, waitingPage)
  const pageCount = Math.max(1, Math.ceil((started.data?.total ?? 0) / LIMIT))
  const waitingPages = Math.max(1, Math.ceil((waiting.data?.total ?? 0) / LIMIT))
  const from = (page - 1) * LIMIT + 1

  return (
    <div className="flex flex-1 flex-col gap-12 pt-3">
      <section aria-labelledby="shelf-title" className="flex flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-foreground/80 pb-3">
          <h2 id="shelf-title" className="flex items-baseline gap-2.5 text-xl font-black text-brand">
            {t('started')}
            {started.data ? (
              <span className="text-sm font-bold text-muted tabular-nums">{started.data.total}</span>
            ) : null}
          </h2>
          <div className="w-full sm:w-72">
            <SpringyInput
              size="sm"
              label={t('search')}
              value={text}
              onChange={(e) => setText(e.target.value)}
              trailing={<Search aria-hidden className="size-4 text-muted" />}
            />
          </div>
        </div>
        {started.isPending ? <LoadingStatus label={t('loading')} /> : null}
        {started.isError ? <QueryError query={started} className="py-10" /> : null}
        {started.data?.items.length === 0 ? (
          <EmptyState
            variant={q ? 'filtered' : 'empty'}
            title={q ? t('noMatch') : t('empty')}
            hint={q ? te('filteredHint') : t('emptyHint')}
            action={q ? <ClearFiltersButton onClick={() => setText('')} /> : undefined}
          />
        ) : null}
        <ol className={cn('divide-y', started.isPlaceholderData && 'opacity-70')}>
          {started.data?.items.map((p, i) => (
            <ShelfRow key={p.projectId} proposal={p} index={i} />
          ))}
        </ol>
        {pageCount > 1 ? (
          <ListFooter
            total={started.data?.total ?? null}
            totalLabel={t('total', { n: started.data?.total ?? 0 })}
            rangeLabel={t('range', { from, to: from + (started.data?.items.length ?? 1) - 1 })}
            page={page}
            pageCount={pageCount}
            onChange={setPage}
          />
        ) : null}
      </section>

      {waiting.data && waiting.data.total > 0 ? (
        <section aria-labelledby="waiting-title" className="flex flex-col gap-1">
          <h2 id="waiting-title" className="flex items-baseline gap-2 text-sm font-black text-brand">
            {t('waiting')}
            <span className="font-bold text-muted tabular-nums">{waiting.data.total}</span>
          </h2>
          <ul className="divide-y">
            {waiting.data.items.map((p) => (
              <li key={p.projectId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="min-w-0 flex-1 basis-60">
                  <span className="block truncate text-sm font-bold">{p.name}</span>
                  <span className="text-xs text-muted">
                    {[p.clientName, p.divisionName, p.code].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {t('principles', { n: p.principles })}
                </span>
                <Link
                  href={routes.proposals.detail(p.projectId)}
                  aria-label={t(p.canEdit ? 'startFor' : 'openFor', { name: p.name })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-3 text-[13px] font-bold transition-colors hover:bg-surface-2"
                >
                  {t(p.canEdit ? 'start' : 'open')}
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              </li>
            ))}
          </ul>
          {waitingPages > 1 ? (
            <ListFooter
              total={waiting.data.total}
              totalLabel={t('total', { n: waiting.data.total })}
              rangeLabel=""
              page={waitingPage}
              pageCount={waitingPages}
              onChange={setWaitingPage}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

function ShelfRow({ proposal: p, index }: { proposal: Summary; index: number }) {
  const t = useTranslations('proposals.shelf')
  const format = useFormatter()
  const { items, written, pages } = stripCounts(p.chapters)
  return (
    <li
      style={stagger(index)}
      className="m-fade-up group relative grid gap-x-10 gap-y-5 py-8 transition-colors lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_19rem] lg:items-center"
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-link">{p.clientName ?? p.divisionName}</p>
        <h3 className="mt-1.5 text-2xl leading-tight font-black break-keep text-brand">
          <Link
            href={routes.proposals.detail(p.projectId)}
            className="line-clamp-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-primary"
          >
            {p.name}
          </Link>
        </h3>
        <p className="mt-2 text-xs text-muted">
          {[
            p.closed ? t('closed') : null,
            p.updatedAt
              ? t('updated', {
                  when: format.dateTime(new Date(p.updatedAt), { dateStyle: 'medium' }),
                })
              : null,
            p.updatedBy,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="min-w-0">
        {items > 0 ? (
          <ProposalStrip chapters={p.chapters} />
        ) : (
          <p className="text-[13px] text-muted">{t('noOutline')}</p>
        )}
      </div>
      <dl className="flex items-end gap-7 lg:justify-end">
        <Figure label={t('written')} value={written} of={items} note={t('pages', { n: pages })} />
        <Figure label={t('placed')} value={p.placed} of={p.principles} />
        <ArrowRight
          aria-hidden
          className="mb-1 hidden size-5 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary lg:block"
        />
      </dl>
    </li>
  )
}

function Figure({ label, value, of, note }: { label: string; value: number; of: number; note?: string }) {
  return (
    <div className="flex min-w-20 flex-col-reverse gap-1">
      <dt className="text-xs text-muted">
        {label}
        {note ? <span className="tabular-nums"> · {note}</span> : null}
      </dt>
      <dd className="flex items-baseline gap-1 leading-none">
        <span className="text-3xl font-black text-foreground">
          <RollingNumber value={value} />
        </span>
        <span className="text-sm text-muted tabular-nums">/{of}</span>
      </dd>
    </div>
  )
}
