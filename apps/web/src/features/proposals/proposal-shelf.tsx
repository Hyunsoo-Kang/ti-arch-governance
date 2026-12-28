'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { outlineChapters } from '@tig/rules'
import { ArrowRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { ListFooter } from '@/shared/ui/list-footer'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ProposalStrip, stripCounts } from '@/shared/ui/proposal-strip'
import { QueryError } from '@/shared/ui/query-error'
import { stagger } from '@/shared/ui/record'
import { LoadingStatus } from '@/shared/ui/skeleton'
import { defaultRows } from './outline-model'

type Summary = Schemas['ProposalSummaryDto']

/** 빈 제안서 그림: 기본 목차의 장마다 항목 수만큼 빈 종이 */
const BLANK = outlineChapters(defaultRows(), () => 0)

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
  // 시작한 제안서가 하나도 없으면 빈 그림 대신 시작할 프로젝트를 앞에 세운다
  const fresh = started.data?.total === 0 && (waiting.data?.total ?? 0) > 0
  const total = fresh ? waiting.data?.total : started.data?.total
  const from = (page - 1) * LIMIT + 1

  const waitingList = (
    <>
      <ul className={cn('divide-y', waiting.isPlaceholderData && 'opacity-70')}>
        {waiting.data?.items.map((p, i) => (
          <WaitingRow key={p.projectId} proposal={p} index={i} lead={fresh} />
        ))}
      </ul>
      {waitingPages > 1 ? (
        <ListFooter
          total={waiting.data?.total ?? null}
          totalLabel={t('total', { n: waiting.data?.total ?? 0 })}
          rangeLabel=""
          page={waitingPage}
          pageCount={waitingPages}
          onChange={setWaitingPage}
        />
      ) : null}
    </>
  )

  return (
    <div className="flex flex-1 flex-col gap-12 pt-3">
      <section aria-labelledby="shelf-title" className="flex flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-foreground/80 pb-3">
          <h2 id="shelf-title" className="flex items-baseline gap-2.5 text-xl font-black text-brand">
            {t(fresh ? 'waiting' : 'started')}
            {total === undefined ? null : (
              <span className="text-sm font-bold text-muted tabular-nums">{total}</span>
            )}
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
        {started.isPending || (started.data?.total === 0 && waiting.isPending) ? (
          <LoadingStatus label={t('loading')} />
        ) : null}
        {started.isError ? <QueryError query={started} className="py-10" /> : null}
        {started.data?.items.length === 0 && !waiting.isPending && !fresh ? (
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
        {fresh ? waitingList : null}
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

      {!fresh && (waiting.data?.total ?? 0) > 0 ? (
        <section aria-labelledby="waiting-title" className="flex flex-col">
          <h2
            id="waiting-title"
            className="flex items-baseline gap-2 border-b pb-3 text-base font-black text-brand"
          >
            {t('waiting')}
            <span className="text-sm font-bold text-muted tabular-nums">{waiting.data?.total}</span>
          </h2>
          {waitingList}
        </section>
      ) : null}
    </div>
  )
}

/** 제안서가 없는 프로젝트: 빈 종이 묶음에 올리면 앞에서부터 차오른다 */
function WaitingRow({ proposal: p, index, lead }: { proposal: Summary; index: number; lead: boolean }) {
  const t = useTranslations('proposals.shelf')
  let order = 0
  return (
    <li
      style={stagger(index)}
      className={cn(
        'm-fade-up group relative grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_19rem] lg:items-center',
        lead ? 'py-8' : 'py-5',
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-link">{p.clientName ?? p.divisionName}</p>
        <h3
          className={cn(
            'mt-1 line-clamp-2 leading-tight font-black break-keep text-brand',
            lead ? 'text-2xl' : 'text-lg',
          )}
        >
          {p.name}
        </h3>
        <p className="mt-1.5 text-xs text-muted tabular-nums">
          {[p.code, t('principles', { n: p.principles })].join(' · ')}
        </p>
      </div>
      <div aria-hidden className="flex flex-wrap items-end gap-x-5 gap-y-3 max-sm:hidden">
        {BLANK.map((chapter) => (
          <span key={chapter.id} className="flex gap-1">
            {chapter.items.map((_, i) => (
              <span
                key={i}
                style={{ transitionDelay: `${order++ * 25}ms` }}
                className="h-6 w-[18px] rounded-[3px] border border-dashed border-muted/50 transition-[background-color,border-color,translate] duration-300 group-focus-within:border-primary group-focus-within:bg-primary/25 group-hover:-translate-y-0.5 group-hover:border-primary group-hover:bg-primary/25 motion-reduce:transition-none"
              />
            ))}
          </span>
        ))}
      </div>
      <div className="lg:justify-self-end">
        <Button asChild size="toolbar" variant={lead && p.canEdit ? 'primary' : 'outline'}>
          <Link
            href={routes.proposals.detail(p.projectId)}
            aria-label={t(p.canEdit ? 'startFor' : 'openFor', { name: p.name })}
            className="after:absolute after:inset-0"
          >
            {t(p.canEdit ? 'start' : 'open')}
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </Button>
      </div>
    </li>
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
