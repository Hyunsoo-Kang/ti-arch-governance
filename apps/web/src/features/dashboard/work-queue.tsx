'use client'

import { CircleCheckBig } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Segment } from '@/shared/ui/segment'
import { BUCKETS, type Bucket, type Domain, type QueueRow, type SlaTone } from './work-buckets'

type Filter = 'all' | Bucket
const FILTERS: readonly Filter[] = ['all', ...BUCKETS]

export const DOMAIN_FILL: Record<Domain, string> = {
  PRN: 'bg-primary',
  BSL: 'bg-st-waiver',
  ADR: 'bg-st-superseded',
  REV: 'bg-st-review',
  CMP: 'bg-st-accepted',
  SYS: 'bg-st-draft',
}

const TONE: Record<SlaTone, string> = {
  late: 'bg-st-rejected/12 text-st-rejected',
  warn: 'bg-st-needs/14 text-st-needs',
  calm: 'bg-st-review/12 text-st-review',
  quiet: 'bg-surface-2 text-muted',
}

const BUCKET_DOT: Record<Bucket, string> = {
  overdue: 'bg-st-rejected',
  soon: 'bg-st-needs',
  turn: 'bg-st-review',
  watch: 'bg-st-draft',
}

/**
 * 작업 대기열(홈 대시보드). 서버가 묶고 SLA를 계산한 할 일을 급한 순서로 보이고,
 * 묶음 단추로 넘김·임박·내 차례·참고만 골라 볼 수 있다.
 */
export function WorkQueue({ rows }: { rows: readonly QueueRow[] }) {
  const t = useTranslations('home.dashboard.queue')
  const ti = useTranslations('inbox')
  const [filter, setFilter] = useState<Filter>('all')
  const count = (f: Filter) => (f === 'all' ? rows.length : rows.filter((r) => r.bucket === f).length)

  if (rows.length === 0)
    return (
      <div className="flex items-center gap-4 rounded-xl bg-st-accepted/6 px-5 py-6 xl:flex-1 xl:justify-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-st-accepted/12 text-st-accepted">
          <CircleCheckBig aria-hidden className="size-5" />
        </span>
        <div>
          <p className="text-sm font-black text-foreground">{ti('emptyWork')}</p>
          <p className="mt-0.5 text-xs text-muted">{ti('emptyWorkHint')}</p>
        </div>
      </div>
    )

  const groups = (filter === 'all' ? BUCKETS : [filter])
    .map((bucket) => ({ bucket, list: rows.filter((r) => r.bucket === bucket) }))
    .filter((g) => filter !== 'all' || g.list.length > 0)

  const slaText = (row: QueueRow) => {
    switch (row.sla.kind) {
      case 'late':
        return t('lateBy', { days: row.sla.days })
      case 'today':
        return t('today')
      case 'due':
        return t('dday', { days: row.sla.days })
      case 'waiting':
        return t('waiting', { days: row.sla.days })
      default:
        return t('new')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Segment
        label={t('filter')}
        options={FILTERS}
        value={filter}
        onChange={setFilter}
        text={(f) => t('filterCount', { label: t(`buckets.${f}`), count: count(f) })}
      />
      {/* 넓은 화면: 목록 높이가 줄 높이를 밀어 올리지 않게 절대 배치로 패널 남은 칸만 채운다 */}
      <div className="relative min-h-0 flex-1 xl:min-h-[20rem]">
        <div className="-mx-1 max-h-[29rem] overflow-y-auto overscroll-contain px-1 pb-1 xl:absolute xl:inset-0 xl:max-h-none">
          {groups.map(({ bucket, list }) => (
            <section key={bucket} aria-labelledby={`queue-${bucket}`} className="mt-2 first:mt-0">
              <h3
                id={`queue-${bucket}`}
                className="sticky top-0 z-10 flex items-center gap-2 bg-surface py-1.5 text-[11px] font-black tracking-[0.18em] text-muted"
              >
                <span aria-hidden className={cn('size-1.5 rounded-full', BUCKET_DOT[bucket])} />
                {t(`buckets.${bucket}`)}
                <span className="font-mono tabular-nums">{list.length}</span>
                <span aria-hidden className="h-px flex-1 bg-border" />
              </h3>
              {list.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-3 text-xs text-muted">
                  {t('groupEmpty')}
                </p>
              ) : (
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                  {list.map((row, i) => {
                    const body = (
                      <>
                        <span
                          aria-hidden
                          className={cn('size-2 shrink-0 rounded-full', DOMAIN_FILL[row.domain])}
                        />
                        <span className="w-9 shrink-0 font-mono text-[11px] font-bold text-muted">
                          {row.domain}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-2 text-xs">
                            <span className="shrink-0 font-bold text-muted">
                              {ti.has(`kinds.${row.kind}`) ? ti(`kinds.${row.kind}`) : row.kind}
                            </span>
                            {row.source ? (
                              <span className="truncate rounded bg-surface-2 px-1.5 py-px font-mono text-[11px] font-bold text-foreground">
                                {row.source}
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block truncate text-sm font-bold text-foreground">
                            {row.reason}
                          </span>
                        </span>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 font-mono text-[11px] font-black tabular-nums',
                            TONE[row.tone],
                          )}
                        >
                          {row.tone === 'late' ? (
                            <span aria-hidden className="relative flex size-1.5">
                              <span className="absolute inset-0 rounded-full bg-current opacity-60 motion-safe:animate-ping" />
                              <span className="relative size-1.5 rounded-full bg-current" />
                            </span>
                          ) : null}
                          {slaText(row)}
                        </span>
                      </>
                    )
                    const className = cn(
                      'group flex items-center gap-3 rounded-lg border border-transparent bg-background px-3 py-2.5 transition-colors hover:border-primary',
                    )
                    return (
                      <li
                        key={row.id}
                        className="m-fade-up"
                        style={{ '--d': `${Math.min(i, 8) * 40}ms` } as CSSProperties}
                      >
                        {row.link ? (
                          <Link href={row.link} className={className}>
                            {body}
                          </Link>
                        ) : (
                          <div className={className}>{body}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
