'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowRight, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { QueryError } from '@/shared/ui/query-error'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { advisorQueries, type RequestListQuery } from './queries'
import { type AiRequestStatus, isRunning } from './request-status'
import { StageBadge } from './stage-badge'
import { UsageMeter } from './usage-meter'
import { routes } from '@/shared/lib/routes'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'

const STATUSES = ['all', 'completed', 'awaiting_scope', 'researching', 'failed'] as const
const FEEDBACK = ['all', 'helpful', 'not_helpful', 'none'] as const
/** 검색어 입력이 멈추고 이만큼 지나면 찾는다 */
const SEARCH_DEBOUNCE_MS = 300
const SEARCH_MAX = 100

const WORKING = { pill: 'bg-primary/10 text-primary', dot: 'bg-primary' }
const STATUS_TONE: Record<AiRequestStatus, { pill: string; dot: string }> = {
  queued: WORKING,
  scoping: WORKING,
  researching: WORKING,
  verifying: WORKING,
  completed: { pill: 'bg-st-accepted/12 text-st-accepted', dot: 'bg-st-accepted' },
  failed: { pill: 'bg-danger/10 text-danger', dot: 'bg-danger' },
  awaiting_scope: { pill: 'bg-st-review/12 text-st-review', dot: 'bg-st-review' },
  canceled: { pill: 'bg-surface-2 text-muted', dot: 'bg-muted' },
}

export function StatusPill({ status, label }: { status: AiRequestStatus; label: string }) {
  const tone = STATUS_TONE[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap',
        tone.pill,
      )}
    >
      <span aria-hidden className="relative grid size-1.5 place-items-center">
        {isRunning(status) ? <span className={cn('m-ping absolute inset-0 rounded-full', tone.dot)} /> : null}
        <span className={cn('relative size-1.5 rounded-full', tone.dot)} />
      </span>
      {label}
    </span>
  )
}

const RING_R = 7
const RING_C = 2 * Math.PI * RING_R

/** 근거 확인률 작은 고리(FR-007). 값은 옆 글자로 읽힌다 */
/** 확인률. 결과는 있는데 낸 인용이 없으면(사내 근거 없이 답함) 비율 대신 그렇다고 적는다 */
function MiniRing({ rate, citations }: { rate: number | null; citations: number | null }) {
  const t = useTranslations('advisor.list')
  if (rate === null && citations === 0)
    return (
      <span className="text-xs text-muted" title={t('noCitationsHint')}>
        {t('noCitations')}
      </span>
    )
  if (rate === null) return <span className="font-mono text-xs text-muted">—</span>
  const tone = rate >= 0.9 ? 'var(--st-accepted)' : rate >= 0.6 ? 'var(--st-waiver)' : 'var(--danger)'
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden viewBox="0 0 18 18" className="size-4 -rotate-90">
        <circle cx="9" cy="9" r={RING_R} fill="none" stroke="var(--border)" strokeWidth={2.5} />
        <circle
          cx="9"
          cy="9"
          r={RING_R}
          fill="none"
          stroke={tone}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - rate)}
        />
      </svg>
      <span className="font-mono text-xs tabular-nums">{Math.round(rate * 100)}%</span>
    </span>
  )
}

/** 권고 이력(FR-020): 상태·평가 필터, 오늘 사용 수 */
export function RequestList() {
  const t = useTranslations('advisor.list')
  const te = useTranslations('emptyState')
  const ts = useTranslations('advisor.request.status')
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all')
  const [feedback, setFeedback] = useState<(typeof FEEDBACK)[number]>('all')
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = draft.trim()
      if (next === q) return
      setQ(next)
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [draft, q])
  const filtered = status !== 'all' || feedback !== 'all' || q !== ''
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'advisor')
  const pageSize = limit ?? 10
  const query: RequestListQuery = {
    ...(status !== 'all' ? { status } : {}),
    ...(feedback !== 'all' ? { feedback } : {}),
    ...(q ? { q } : {}),
    page,
    limit: pageSize,
  }
  const list = useQuery({
    ...advisorQueries.requests(query),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
  })
  const loading = !list.isError && (limit === null || list.isPending)
  const items = loading ? [] : (list.data?.items ?? [])
  const total = list.data?.total ?? 0
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-72">
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            size="sm"
            maxLength={SEARCH_MAX}
            value={draft}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <FilterSelect
          label={t('filter.status')}
          value={status}
          options={STATUSES.map((v) => ({ value: v, label: v === 'all' ? t('all') : ts(v) }))}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
        />
        <FilterSelect
          label={t('filter.feedback')}
          value={feedback}
          options={FEEDBACK.map((v) => ({ value: v, label: t(`feedback.${v}`) }))}
          onChange={(v) => {
            setFeedback(v)
            setPage(1)
          }}
        />
        {list.data ? (
          <UsageMeter className="ml-auto w-44" used={list.data.todayUsed} limit={list.data.dailyLimit} />
        ) : null}
      </div>
      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-2xl border bg-background lg:min-h-0 lg:flex-1"
      >
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface/70 text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="hidden w-32 px-4 py-2.5 font-medium sm:table-cell">
                {t('col.id')}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.requirement')}
              </th>
              <th scope="col" className="hidden w-44 px-4 py-2.5 font-medium md:table-cell">
                {t('col.scope')}
              </th>
              <th scope="col" className="w-36 px-4 py-2.5 font-medium">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-32 px-4 py-2.5 text-right font-medium lg:table-cell">
                {t('col.verified')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  { kind: 'code', className: 'hidden sm:table-cell' },
                  'title',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[110px]'] },
                  'badge',
                  { kind: 'code', className: 'hidden lg:table-cell' },
                ]}
              />
            ) : null}
            {items.map((r, i) => (
              <tr
                key={r.id}
                className="group m-rise relative h-14 transition-colors hover:bg-surface"
                style={{ ...rowStyle, '--d': `${i * 35}ms` } as CSSProperties}
              >
                <td className="hidden px-4 py-2 font-mono text-xs text-muted sm:table-cell">{r.displayId}</td>
                <td className="px-4 py-2">
                  <Link
                    href={routes.advisor.detail(r.id)}
                    className="flex items-center gap-2 font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    <StageBadge stage={r.stage} />
                    <span className="truncate">{r.excerpt || t('noText')}</span>
                  </Link>
                  <span className="mt-0.5 block text-xs text-muted">{formatKstDateTime(r.createdAt)}</span>
                </td>
                <td className="hidden truncate px-4 py-2 text-muted md:table-cell">
                  {[r.division, r.project?.name].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="px-4 py-2">
                  <StatusPill status={r.status} label={ts(r.status)} />
                </td>
                <td className="hidden px-4 py-2 lg:table-cell">
                  <span className="flex items-center justify-end gap-2">
                    <MiniRing rate={r.verifiedRate} citations={r.citationTotal} />
                    <ArrowRight
                      aria-hidden
                      className="size-4 -translate-x-1 text-primary opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100"
                    />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : list.isError ? (
          <QueryError query={list} />
        ) : items.length === 0 ? (
          <EmptyState
            variant={filtered ? 'filtered' : 'empty'}
            title={t('empty')}
            hint={filtered ? te('filteredHint') : undefined}
            action={
              filtered ? (
                <ClearFiltersButton
                  onClick={() => {
                    setStatus('all')
                    setFeedback('all')
                    setDraft('')
                    setQ('')
                    setPage(1)
                  }}
                />
              ) : undefined
            }
          />
        ) : null}
      </div>
      <ListFooter
        total={list.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('range', {
          from: total > 0 ? (page - 1) * pageSize + 1 : 0,
          to: Math.min(total, page * pageSize),
        })}
        page={page}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        onChange={setPage}
      />
    </div>
  )
}
