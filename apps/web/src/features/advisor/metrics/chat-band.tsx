'use client'

import type { Schemas } from '@tig/api-client'
import { MessageSquareText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { percent, percentText } from '../metrics-format'
import { BigCount, Band } from './metric-parts'
import { HUE } from './metric-hues'

export function ChatBand({ m }: { m: Schemas['AiMetricsDto'] }) {
  const t = useTranslations('advisor.metrics')
  const c = m.chat
  const outcomes = [
    { key: 'completed', label: t('chat.completed'), n: c.completed, color: 'bg-st-accepted' },
    { key: 'stopped', label: t('chat.stopped'), n: c.stopped, color: 'bg-st-needs' },
    { key: 'failed', label: t('chat.failed'), n: c.failed, color: 'bg-danger' },
  ]
  const sum = Math.max(
    1,
    outcomes.reduce((s, o) => s + o.n, 0),
  )
  const stats: [string, string][] = [
    [t('chat.avg'), c.avgMs === null ? '—' : t('chat.seconds', { n: (c.avgMs / 1000).toFixed(1) })],
    [t('verified'), percentText(percent(c.avgVerifiedRate))],
    [t('helpful'), percentText(percent(c.helpfulRate))],
    [t('chat.failure'), percentText(percent(c.failureRate))],
  ]
  return (
    <Band
      icon={<MessageSquareText />}
      title={t('chat.group')}
      hue={HUE.chat}
      lead={<BigCount value={c.turns} label={t('chat.turns')} />}
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-[11px] font-bold text-muted">{t('chat.outcome')}</h3>
        <span aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-2">
          {outcomes.map((o, i) =>
            o.n > 0 ? (
              <span
                key={o.key}
                className={cn('m-grow-x h-full', o.color)}
                style={{ width: `${(o.n / sum) * 100}%`, ['--d' as string]: `${i * 100}ms` }}
              />
            ) : null,
          )}
        </span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
          {outcomes.map((o) => (
            <li key={o.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2 rounded-sm', o.color)} />
              {o.label} <b className="text-foreground">{o.n}</b>
            </li>
          ))}
        </ul>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 bg-background px-3.5 py-2.5">
            <dt className="text-[11px] text-muted">{label}</dt>
            <dd className="font-mono text-base font-black text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Band>
  )
}
