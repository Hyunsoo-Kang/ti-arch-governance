'use client'

import type { Schemas } from '@tig/api-client'
import { FileSearch, LayoutTemplate, MessageSquareText, Scale } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type CSSProperties, type ReactNode, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { LoadingStatus } from '@/shared/ui/skeleton'
import { kstDay, percent, useAiMetrics } from './ai-admin-shared'
import { DailyChart } from './daily-chart'

type Metrics = Schemas['AiMetricsDto']
const RANGES = ['7', '30', '90'] as const
/** 묶음마다 다른 색조: 권고=파랑, 채팅=청록, 배치=보라 */
const HUE = {
  advice: 'var(--primary)',
  chat: 'var(--st-waiver)',
  layout: 'var(--st-superseded)',
  judgments: 'var(--st-accepted)',
} as const
const JUDGE_FEATURES = ['claims', 'scope', 'adrCheck', 'compliance'] as const

/** AI 현황(US6, FR-022): 요청 수·실패율·대체율·확인률·만족도·초안 전환율과 일별 흐름. 원문은 없다 */
export function MetricsView() {
  const t = useTranslations('advisor.metrics')
  const [range, setRange] = useState<(typeof RANGES)[number]>('30')
  const from = kstDay(Number(range) - 1)
  const to = kstDay(0)
  const metrics = useAiMetrics(from, to)
  const m = metrics.data
  const points = Array.from({ length: Number(range) }, (_, i) => {
    const date = kstDay(Number(range) - 1 - i)
    const hit = m?.daily.find((d) => d.date === date)
    return { date, requests: hit?.requests ?? 0, verifiedRate: hit?.verifiedRate ?? null }
  })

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

      {!m ? (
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

/** 맨 위 핵심 지표 띠: 한 판을 칸으로 나눈다 */
function Kpis({ m }: { m: Metrics }) {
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
      sub: `${t('kind.advice')} ${m.byKind.advice} · ${t('kind.draftCheck')} ${m.byKind.draftCheck}`,
      hue: HUE.advice,
    },
    {
      label: t('verified'),
      value: percent(m.verifiedRate),
      unit: '%',
      sub: `${t('chat.group')} ${pctText(percent(m.chat.avgVerifiedRate))}`,
      hue: HUE.advice,
      ring: true,
    },
    {
      label: t('helpful'),
      value: percent(m.helpfulRate),
      unit: '%',
      sub: `${t('chat.group')} ${pctText(percent(m.chat.helpfulRate))}`,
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

/** 0~100 고리. 장식이며 값은 옆 글자가 알린다 */
function Ring({ value, hue, size = 44 }: { value: number | null; hue: string; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 36 36" className="shrink-0 -rotate-90">
      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-2)" strokeWidth="4" />
      {value !== null ? (
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke={hue}
          strokeWidth="4"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${value} 100`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      ) : null}
    </svg>
  )
}

/** 묶음 판: 색조는 머리의 아이콘 칩과 왼쪽 위 옅은 번짐으로만 준다 */
function Band({
  icon,
  title,
  hue,
  lead,
  children,
}: {
  icon: ReactNode
  title: string
  hue: string
  lead: ReactNode
  children: ReactNode
}) {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border bg-surface p-5 shadow-card sm:p-6"
      style={{ '--hue': hue } as CSSProperties}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_0%_0%,color-mix(in_srgb,var(--hue)_12%,transparent),transparent_70%)]"
      />
      <div className="relative flex flex-col gap-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--hue)_16%,transparent)] text-foreground [&>svg]:size-4.5"
            >
              {icon}
            </span>
            <h2 className="text-base font-black text-brand">{title}</h2>
          </div>
          {lead}
        </header>
        {children}
      </div>
    </section>
  )
}

function BigCount({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="font-mono text-3xl leading-none font-black text-foreground">
        <RollingNumber value={value} />
      </span>
      <span className="mt-1 text-[11px] text-muted">{label}</span>
    </div>
  )
}

/** 비율 막대 한 줄 */
function RateBar({ label, value, tone }: { label: string; value: number | null; tone?: 'danger' }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
      <span className="truncate text-xs font-bold text-foreground">{label}</span>
      <span className="font-mono text-xs font-bold text-foreground tabular-nums">
        {value === null ? '—' : `${value}%`}
      </span>
      <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <span
          className={cn(
            'm-grow-x block h-full rounded-full',
            tone === 'danger' ? 'bg-danger' : 'bg-[var(--hue)]',
          )}
          style={{ width: `${value ?? 0}%` }}
        />
      </span>
    </li>
  )
}

function AdviceBand({ m }: { m: Metrics }) {
  const t = useTranslations('advisor.metrics')
  const kinds = m.byKind.advice + m.byKind.draftCheck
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

function ChatBand({ m }: { m: Metrics }) {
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
    [t('verified'), pctText(percent(c.avgVerifiedRate))],
    [t('helpful'), pctText(percent(c.helpfulRate))],
    [t('chat.failure'), pctText(percent(c.failureRate))],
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

function LayoutBand({ m }: { m: Metrics }) {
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
          <span className="font-mono text-xl font-black text-foreground tabular-nums">{pctText(rate)}</span>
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

/** 보정 판정 묶음(011 FR-004): 기능별 호출·실패·지연·입력 토큰. 판정 호출은 권고·채팅 수와 따로 센다 */
function JudgmentBand({ m }: { m: Metrics }) {
  const t = useTranslations('advisor.metrics.judgments')
  const j = m.judgments
  const seconds = (ms: number | null | undefined) =>
    ms === null || ms === undefined ? '—' : t('seconds', { n: (ms / 1000).toFixed(2) })
  const stats: [string, string][] = [
    [t('failure'), pctText(percent(j.failureRate))],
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

function ReasonList({ title, items }: { title: string; items: { label: string; n: number }[] }) {
  const t = useTranslations('advisor.metrics')
  const top = Math.max(1, ...items.map((i) => i.n))
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[11px] font-bold text-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted">{t('layout.none')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
              <span className="truncate text-xs text-foreground">{r.label}</span>
              <span className="font-mono text-xs font-bold text-foreground tabular-nums">{r.n}</span>
              <span aria-hidden className="col-span-2 h-1 overflow-hidden rounded-full bg-surface-2">
                <span
                  className="m-grow-x block h-full rounded-full bg-[var(--hue)]"
                  style={{ width: `${(r.n / top) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const pctText = (v: number | null) => (v === null ? '—' : `${v}%`)
