'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'

const STATUSES = ['all', 'completed', 'awaiting_scope', 'researching', 'failed'] as const
const FEEDBACK = ['all', 'helpful', 'not_helpful', 'none'] as const

export const STATUS_TONE: Record<string, string> = {
  completed: 'bg-st-accepted/12 text-st-accepted',
  failed: 'bg-danger/10 text-danger',
  awaiting_scope: 'bg-st-review/12 text-st-review',
  canceled: 'bg-surface-2 text-muted',
}

/** 내 권고 이력(FR-020): 상태·평가 필터, 오늘 사용 수 */
export function RequestList() {
  const t = useTranslations('advisor.list')
  const ts = useTranslations('advisor.request.status')
  const problem = useProblemMessage()
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all')
  const [feedback, setFeedback] = useState<(typeof FEEDBACK)[number]>('all')
  const [page, setPage] = useState(1)
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'advisor')
  const pageSize = limit ?? 10
  const query = {
    ...(status !== 'all' ? { status } : {}),
    ...(feedback !== 'all' ? { feedback } : {}),
    page,
    limit: pageSize,
  }
  const list = useQuery({
    queryKey: ['advisor-requests', query],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/api/v1/advisor/requests', { params: { query } })),
  })
  const loading = !list.isError && (limit === null || list.isPending)
  const items = loading ? [] : (list.data?.items ?? [])
  const total = list.data?.total ?? 0
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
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
        <span className="ml-auto text-xs text-muted tabular-nums">
          {list.data ? t('usage', { used: list.data.todayUsed, limit: list.data.dailyLimit }) : ''}
        </span>
        <Button asChild className="rounded-full">
          <Link href="/advisor/new">
            <Plus aria-hidden className="size-4" />
            {t('new')}
          </Link>
        </Button>
      </div>
      <div ref={boxRef} className="overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1">
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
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
              <th scope="col" className="w-28 px-4 py-2.5 font-medium">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-24 px-4 py-2.5 text-right font-medium lg:table-cell">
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
            {items.map((r) => (
              <tr key={r.id} className="relative h-14 transition-colors hover:bg-surface" style={rowStyle}>
                <td className="hidden px-4 py-2 font-mono text-xs text-muted sm:table-cell">{r.displayId}</td>
                <td className="px-4 py-2">
                  <Link
                    href={`/advisor/${r.id}`}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {r.excerpt || t('noText')}
                  </Link>
                  <span className="mt-0.5 block text-xs text-muted">{formatKstDateTime(r.createdAt)}</span>
                </td>
                <td className="hidden truncate px-4 py-2 text-muted md:table-cell">
                  {[r.division, r.project?.name].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                      STATUS_TONE[r.status] ?? 'bg-primary/10 text-primary',
                    )}
                  >
                    {ts(r.status)}
                  </span>
                </td>
                <td className="hidden px-4 py-2 text-right font-mono text-xs tabular-nums lg:table-cell">
                  {r.verifiedRate === null ? '—' : `${Math.round(r.verifiedRate * 100)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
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
