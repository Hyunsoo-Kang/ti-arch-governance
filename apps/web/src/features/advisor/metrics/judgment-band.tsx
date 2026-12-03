'use client'

import type { Schemas } from '@tig/api-client'
import { Scale } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { percent, percentText } from '../metrics-format'
import { BigCount, Band } from './metric-parts'
import { HUE } from './metric-hues'

const JUDGE_FEATURES = ['claims', 'scope', 'adrCheck', 'compliance'] as const

/** 보정 판정 묶음(011 FR-004): 기능별 호출·실패·지연·입력 토큰. 판정 호출은 권고·채팅 수와 따로 센다 */
export function JudgmentBand({ m }: { m: Schemas['AiMetricsDto'] }) {
  const t = useTranslations('advisor.metrics.judgments')
  const j = m.judgments
  const seconds = (ms: number | null | undefined) =>
    ms === null || ms === undefined ? '—' : t('seconds', { n: (ms / 1000).toFixed(2) })
  const stats: [string, string][] = [
    [t('failure'), percentText(percent(j.failureRate))],
    [t('p95'), seconds(j.p95Ms)],
    [t('tokens'), j.inputTokens.toLocaleString()],
  ]
  const rows = JUDGE_FEATURES.map((feature) => j.byFeature.find((f) => f.feature === feature)).filter(
    (f): f is NonNullable<typeof f> => f !== undefined,
  )
  const top = Math.max(1, ...rows.map((r) => r.calls))
  return (
    <Band
      icon={<Scale />}
      title={t('group')}
      hue={HUE.judgments}
      lead={<BigCount value={j.calls} label={t('calls')} />}
    >
      <p className="-mt-2 text-xs text-muted">{t('hint')}</p>
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 bg-background px-3.5 py-2.5">
            <dt className="text-[11px] text-muted">{label}</dt>
            <dd className="font-mono text-base font-black text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full text-xs tabular-nums">
        <caption className="sr-only">{t('table')}</caption>
        <thead>
          <tr className="text-left text-[11px] text-muted">
            <th scope="col" className="pb-1.5 font-bold">
              {t('feature')}
            </th>
            <th scope="col" className="pb-1.5 text-right font-bold">
              {t('calls')}
            </th>
            <th scope="col" className="pb-1.5 text-right font-bold">
              {t('failed')}
            </th>
            <th scope="col" className="hidden pb-1.5 text-right font-bold sm:table-cell">
              {t('avg')}
            </th>
            <th scope="col" className="pb-1.5 text-right font-bold">
              {t('p95')}
            </th>
            <th scope="col" className="hidden pb-1.5 text-right font-bold sm:table-cell">
              {t('tokens')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.feature} className="border-t">
              <th scope="row" className="py-2 pr-3 text-left font-bold text-foreground">
                <span className="flex flex-col gap-1">
                  {t(`features.${r.feature}`)}
                  <span aria-hidden className="h-1 w-full max-w-40 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className="m-grow-x block h-full rounded-full bg-[var(--hue)]"
                      style={{ width: `${(r.calls / top) * 100}%` }}
                    />
                  </span>
                </span>
              </th>
              <td className="py-2 text-right font-mono font-bold text-foreground">{r.calls}</td>
              <td
                className={cn(
                  'py-2 text-right font-mono',
                  r.failed > 0 ? 'font-bold text-danger' : 'text-muted',
                )}
              >
                {r.failed}
              </td>
              <td className="hidden py-2 text-right font-mono text-foreground sm:table-cell">
                {seconds(r.avgMs)}
              </td>
              <td className="py-2 text-right font-mono text-foreground">{seconds(r.p95Ms)}</td>
              <td className="hidden py-2 text-right font-mono text-muted sm:table-cell">
                {r.inputTokens.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Band>
  )
}
