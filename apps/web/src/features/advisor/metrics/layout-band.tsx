'use client'

import type { Schemas } from '@tig/api-client'
import { LayoutTemplate } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { percent, percentText } from '../metrics-format'
import { BigCount, Band, ReasonList, Ring } from './metric-parts'
import { HUE } from './metric-hues'

export function LayoutBand({ m }: { m: Schemas['AiMetricsDto'] }) {
  const t = useTranslations('advisor.metrics')
  const l = m.layout
  const rate = percent(l.aiLayoutRate)
  const reasons = (counts: Record<string, number>) =>
    Object.entries(counts)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => ({ label: t.has(`layout.reason.${k}`) ? t(`layout.reason.${k}`) : k, n }))
  return (
    <Band
      icon={<LayoutTemplate />}
      title={t('layout.group')}
      hue={HUE.layout}
      lead={<BigCount value={l.surfaces} label={t('layout.surfaces')} />}
    >
      <div className="flex items-center gap-3">
        <Ring value={rate} hue={HUE.layout} size={52} />
        <div className="flex flex-col">
          <span className="font-mono text-xl font-black text-foreground tabular-nums">
            {percentText(rate)}
          </span>
          <span className="text-xs text-muted">{t('layout.rate')}</span>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <ReasonList title={t('layout.fallback')} items={reasons(l.fallbackByReason)} />
        <ReasonList title={t('layout.dropped')} items={reasons(l.droppedByReason)} />
      </div>
    </Band>
  )
}
