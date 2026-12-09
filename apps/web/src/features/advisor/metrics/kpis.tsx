'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { percent, percentText } from '../metrics-format'
import { Ring } from './metric-parts'
import { HUE } from './metric-hues'

export function Kpis({ m }: { m: Schemas['AiMetricsDto'] }) {
  const t = useTranslations('advisor.metrics')
  const items: {
    label: string
    value: number | null
    unit?: string
    sub: ReactNode
    hue: string
    ring?: boolean
  }[] = [
    {
      label: t('requests'),
      value: m.requests,
      unit: t('unit'),
      sub: `${t('kind.advice')} ${m.byKind.advice} · ${t('kind.draftCheck')} ${m.byKind.draftCheck} · ${t('kind.proposal')} ${m.byKind.proposal}`,
      hue: HUE.advice,
    },
    {
      label: t('verified'),
      value: percent(m.verifiedRate),
      unit: '%',
      sub: `${t('chat.group')} ${percentText(percent(m.chat.avgVerifiedRate))}`,
      hue: HUE.advice,
      ring: true,
    },
    {
      label: t('helpful'),
      value: percent(m.helpfulRate),
      unit: '%',
      sub: `${t('chat.group')} ${percentText(percent(m.chat.helpfulRate))}`,
      hue: HUE.advice,
      ring: true,
    },
    {
      label: t('chat.turns'),
      value: m.chat.turns,
      unit: t('unit'),
      sub:
        m.chat.avgMs === null
          ? `${t('chat.avg')} —`
          : `${t('chat.avg')} ${t('chat.seconds', { n: (m.chat.avgMs / 1000).toFixed(1) })}`,
      hue: HUE.chat,
    },
  ]
  return (
    <section aria-label={t('kpi')} className="overflow-hidden rounded-2xl border bg-surface shadow-card">
      <dl className="grid grid-cols-2 lg:grid-cols-4 [&>div]:border-border max-lg:[&>div:nth-child(-n+2)]:border-b max-lg:[&>div:nth-child(odd)]:border-r lg:[&>div:not(:last-child)]:border-r">
        {items.map((k, i) => (
          // dl 바로 아래 div에는 dt·dd만 둔다(고리는 장식이라 dd 안에 aria-hidden으로)
          <div
            key={k.label}
            className="m-fade-up relative flex min-w-0 flex-col gap-1 px-4 py-4 pr-16 sm:px-5 sm:pr-18"
            style={{ ['--d' as string]: `${i * 60}ms` }}
          >
            <dt className="text-xs font-bold text-muted">{k.label}</dt>
            <dd className="flex items-baseline gap-0.5 font-mono text-2xl leading-none font-black text-foreground sm:text-3xl">
              {k.value === null ? '—' : <RollingNumber value={k.value} />}
              {k.value !== null && k.unit ? (
                <span className="font-sans text-sm font-bold text-muted">{k.unit}</span>
              ) : null}
              {k.ring ? (
                <span className="absolute top-1/2 right-4 -translate-y-1/2 sm:right-5">
                  <Ring value={k.value} hue={k.hue} />
                </span>
              ) : null}
            </dd>
            <dd className="truncate text-[11px] text-muted">{k.sub}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
