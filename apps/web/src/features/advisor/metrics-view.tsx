'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { FilterSelect } from '@/shared/ui/filter-select'
import { LoadingStatus } from '@/shared/ui/skeleton'

const RANGES = ['7', '30', '90'] as const
const day = (offset: number) =>
  new Date(Date.now() + 9 * 3_600_000 - offset * 86_400_000).toISOString().slice(0, 10)
const pct = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : `${Math.round(v * 100)}%`

/** AI 현황(US6, FR-022): 요청 수·실패율·대체율·확인률·만족도·초안 전환율과 일별 흐름. 원문은 없다 */
export function MetricsView() {
  const t = useTranslations('advisor.metrics')
  const [range, setRange] = useState<(typeof RANGES)[number]>('30')
  const query = { from: day(Number(range) - 1), to: day(0) }
  const metrics = useQuery({
    queryKey: ['advisor-metrics', query],
    queryFn: () => unwrap(api.GET('/api/v1/admin/ai/metrics', { params: { query } })),
  })
  const m = metrics.data
  const tiles: [string, string][] = m
    ? [
        [t('requests'), String(m.requests)],
        [t('verified'), pct(m.verifiedRate)],
        [t('helpful'), pct(m.helpfulRate)],
        [t('conversion'), pct(m.conversionRate)],
        [t('fallback'), pct(m.fallbackRate)],
        [
          t('failure'),
          Object.entries(m.failureRateByProvider)
            .map(([k, v]) => `${k} ${pct(v)}`)
            .join(' · ') || '—',
        ],
      ]
    : []
  const chatTiles: [string, string][] = m
    ? [
        [t('chat.turns'), String(m.chat.turns)],
        [t('verified'), pct(m.chat.avgVerifiedRate)],
        [t('helpful'), pct(m.chat.helpfulRate)],
        [t('chat.failure'), pct(m.chat.failureRate)],
        [t('chat.stopped'), String(m.chat.stopped)],
        [
          t('chat.avg'),
          m.chat.avgMs === null ? '—' : t('chat.seconds', { n: (m.chat.avgMs / 1000).toFixed(1) }),
        ],
      ]
    : []
  const reasons = (counts: Record<string, number> | undefined) => {
    const list = Object.entries(counts ?? {}).filter(([, n]) => n > 0)
    return list.length === 0
      ? t('layout.none')
      : list.map(([k, n]) => `${t.has(`layout.reason.${k}`) ? t(`layout.reason.${k}`) : k} ${n}`).join(' · ')
  }
  const layoutTiles: [string, string][] = m
    ? [
        [t('layout.surfaces'), String(m.layout.surfaces)],
        [t('layout.rate'), pct(m.layout.aiLayoutRate)],
        [t('layout.fallback'), reasons(m.layout.fallbackByReason)],
        [t('layout.dropped'), reasons(m.layout.droppedByReason)],
      ]
    : []
  const max = Math.max(1, ...(m?.daily.map((d) => d.requests) ?? [1]))
  return (
    <div className="flex flex-col gap-6">
      <FilterSelect
        label={t('range')}
        value={range}
        options={RANGES.map((r) => ({ value: r, label: t('days', { n: r }) }))}
        onChange={setRange}
      />
      {!m ? (
        <LoadingStatus label={t('loading')} />
      ) : (
        <>
          {[
            [t('adviceGroup'), tiles],
            [t('chat.group'), chatTiles],
            [t('layout.group'), layoutTiles],
          ].map(([title, list]) => (
            <section key={title as string} className="flex flex-col gap-2">
              <h3 className="text-sm font-black text-brand">{title as string}</h3>
              <dl className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-3">
                {(list as [string, string][]).map(([label, value]) => (
                  <div key={label} className="flex flex-col gap-1 bg-background px-5 py-4">
                    <dt className="text-xs font-bold text-muted">{label}</dt>
                    <dd
                      className={cn(
                        'font-black text-foreground tabular-nums',
                        // 사유별 목록처럼 긴 값은 작게 줄여 칸을 넘치지 않게 한다
                        value.length > 12 ? 'text-sm leading-relaxed' : 'text-2xl',
                      )}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          <figure className="flex flex-col gap-3 rounded-2xl border bg-background p-5">
            <figcaption className="text-sm font-bold text-foreground">{t('daily')}</figcaption>
            {m.daily.length === 0 ? (
              <p className="text-sm text-muted">{t('empty')}</p>
            ) : (
              <ol className="flex h-40 items-end gap-1.5" aria-label={t('daily')}>
                {m.daily.map((d) => (
                  <li key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
                    <span
                      className="block rounded-t-md bg-primary/80 transition-all duration-700 group-hover:bg-primary"
                      style={{ height: `${(d.requests / max) * 100}%` }}
                    />
                    <span className="sr-only">
                      {t('dayValue', { date: d.date, n: d.requests, rate: pct(d.verifiedRate) })}
                    </span>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 rounded-md bg-navy px-2 py-0.5 text-[10px] whitespace-nowrap text-white group-hover:block"
                    >
                      {t('dayValue', { date: d.date.slice(5), n: d.requests, rate: pct(d.verifiedRate) })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </figure>
        </>
      )}
    </div>
  )
}
