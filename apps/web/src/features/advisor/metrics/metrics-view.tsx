'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { QueryError } from '@/shared/ui/query-error'
import { LoadingStatus } from '@/shared/ui/skeleton'
import { dailySeries, kstDay } from '../metrics-format'
import { useAiMetrics } from '../queries'
import { AdviceBand } from './advice-band'
import { ChatBand } from './chat-band'
import { DailyChart } from './daily-chart'
import { JudgmentBand } from './judgment-band'
import { Kpis } from './kpis'
import { LayoutBand } from './layout-band'

const RANGES = ['7', '30', '90'] as const

/** AI 현황(US6, FR-022): 요청 수·실패율·대체율·확인률·만족도·초안 전환율과 일별 흐름. 원문은 없다 */
export function MetricsView() {
  const t = useTranslations('advisor.metrics')
  const [range, setRange] = useState<(typeof RANGES)[number]>('30')
  const from = kstDay(Number(range) - 1)
  const to = kstDay(0)
  const metrics = useAiMetrics(from, to)
  const m = metrics.data
  const points = dailySeries(Number(range), m?.daily ?? [])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SegmentedControl
          label={t('period')}
          size="sm"
          tone="soft"
          value={range}
          options={RANGES.map((r) => ({ value: r, label: t('days', { n: r }) }))}
          onChange={setRange}
        />
        <span className="font-mono text-xs text-muted tabular-nums">
          {from.replaceAll('-', '.')} – {to.replaceAll('-', '.')}
        </span>
      </div>

      {metrics.isError ? (
        <QueryError query={metrics} />
      ) : !m ? (
        <LoadingStatus label={t('loading')} />
      ) : (
        <>
          <Kpis m={m} />

          <figure className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card sm:p-6">
            <figcaption className="text-sm font-black text-brand">{t('daily')}</figcaption>
            {m.requests === 0 ? <p className="text-sm text-muted">{t('empty')}</p> : null}
            <DailyChart points={points} />
          </figure>

          {/* 세 묶음을 한 줄에 같은 높이로 둬 빈 칸이 생기지 않게 한다 */}
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3 [&>*]:h-full">
            <AdviceBand m={m} />
            <ChatBand m={m} />
            <LayoutBand m={m} />
          </div>
          <JudgmentBand m={m} />
        </>
      )}
    </div>
  )
}
