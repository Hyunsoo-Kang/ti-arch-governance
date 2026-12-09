'use client'

import type { Schemas } from '@tig/api-client'
import { FileSearch } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { percent } from '../metrics-format'
import { BigCount, Band, RateBar } from './metric-parts'
import { HUE } from './metric-hues'

export function AdviceBand({ m }: { m: Schemas['AiMetricsDto'] }) {
  const t = useTranslations('advisor.metrics')
  const kinds = m.byKind.advice + m.byKind.draftCheck + m.byKind.proposal
  const failures = Object.entries(m.failureRateByProvider)
  return (
    <Band
      icon={<FileSearch />}
      title={t('adviceGroup')}
      hue={HUE.advice}
      lead={<BigCount value={m.requests} label={t('requests')} />}
    >
      <div className="flex flex-col gap-2">
        <span aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
          {kinds > 0 ? (
            <>
              <span
                className="m-grow-x h-full bg-primary"
                style={{ width: `${(m.byKind.advice / kinds) * 100}%` }}
              />
              <span
                className="m-grow-x h-full bg-accent"
                style={{ width: `${(m.byKind.draftCheck / kinds) * 100}%`, ['--d' as string]: '120ms' }}
              />
              <span
                className="m-grow-x h-full bg-st-accepted"
                style={{ width: `${(m.byKind.proposal / kinds) * 100}%`, ['--d' as string]: '240ms' }}
              />
            </>
          ) : null}
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm bg-primary" />
            {t('kind.advice')} <b className="text-foreground">{m.byKind.advice}</b>
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm bg-accent" />
            {t('kind.draftCheck')} <b className="text-foreground">{m.byKind.draftCheck}</b>
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-sm bg-st-accepted" />
            {t('kind.proposal')} <b className="text-foreground">{m.byKind.proposal}</b>
          </span>
        </span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-[11px] font-bold text-muted">{t('rates')}</h3>
          <ul className="flex flex-col gap-3">
            <RateBar label={t('verified')} value={percent(m.verifiedRate)} />
            <RateBar label={t('helpful')} value={percent(m.helpfulRate)} />
            <RateBar label={t('conversion')} value={percent(m.conversionRate)} />
            <RateBar label={t('fallback')} value={percent(m.fallbackRate)} />
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-[11px] font-bold text-muted">{t('failure')}</h3>
          {failures.length === 0 ? (
            <p className="text-xs text-muted">{t('noValue')}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {failures.map(([provider, rate]) => (
                <RateBar key={provider} label={provider} value={percent(rate)} tone="danger" />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Band>
  )
}
