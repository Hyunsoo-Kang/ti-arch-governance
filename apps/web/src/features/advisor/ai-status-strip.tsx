'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRight, Gauge, KeyRound, Lock, Power, Route, ShieldCheck, ShieldOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { kstDay } from './metrics-format'
import { useAiMetrics } from './queries'

type Settings = Schemas['AiSettingsDto']

/**
 * 설정 탭 맨 위의 시스템 상태 띠: 저장된 설정 기준으로 AI 켜짐·제공자 경로(키 여부)·오늘 전사 사용·외부 전송 차단 부문을 한 줄에 보인다.
 * 상태는 색만이 아니라 아이콘과 글로 함께 알린다.
 */
export function AiStatusStrip({ settings }: { settings: Settings }) {
  const t = useTranslations('advisor.settings')
  const week = useAiMetrics(kstDay(6), kstDay(0))
  const today = useAiMetrics(kstDay(0), kstDay(0))
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = kstDay(6 - i)
    return { date, n: week.data?.daily.find((d) => d.date === date)?.requests ?? 0 }
  })
  const peak = Math.max(1, ...days.map((d) => d.n))
  const todayRequests = week.data ? (days.at(-1)?.n ?? 0) : null
  const blocked = settings.divisions.filter((d) => !d.externalTransfer)
  const allowed = settings.divisions.length - blocked.length
  const keyed = (p: string) => settings.configuredProviders.includes(p)

  return (
    <section
      aria-labelledby="ai-status-title"
      className="relative overflow-hidden rounded-2xl border bg-surface shadow-card"
    >
      {/* 옅은 점 격자: 관제판 질감. 장식이라 읽지 않는다 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(color-mix(in_srgb,var(--muted)_22%,transparent)_1px,transparent_1px)] [background-size:14px_14px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <header className="relative flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-4 pb-1">
        <h2 id="ai-status-title" className="text-xs font-black tracking-wide text-brand">
          {t('status.label')}
        </h2>
        <span className="flex items-center gap-1.5 text-[11px] text-muted">
          <span aria-hidden className="relative flex size-1.5">
            <span className="m-ping absolute inset-0 rounded-full bg-st-accepted/60" />
            <span className="relative size-1.5 rounded-full bg-st-accepted" />
          </span>
          {t('status.live')}
        </span>
      </header>
      <dl className="relative grid divide-y sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1.2fr)] xl:divide-x">
        <Cell
          d={0}
          icon={<Power className="size-4" />}
          tone={settings.enabled ? 'on' : 'off'}
          label={t('status.ai')}
        >
          <span className="flex items-center gap-2">
            <StatusDot on={settings.enabled} />
            <span className="text-xl font-black text-foreground">
              {settings.enabled ? t('status.on') : t('status.off')}
            </span>
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <StatusDot on={settings.layoutEnabled} small />
            {t('status.layout', { state: settings.layoutEnabled ? t('status.on') : t('status.off') })}
          </span>
        </Cell>

        <Cell d={1} icon={<Route className="size-4" />} tone="neutral" label={t('status.provider')}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <ProviderChip
              role={t('status.primary')}
              name={t(`provider.${settings.primaryProvider}`)}
              model={settings.primaryModel}
              keyed={keyed(settings.primaryProvider)}
            />
            <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted" />
            {settings.fallbackProvider ? (
              <ProviderChip
                role={t('status.fallback')}
                name={t(`provider.${settings.fallbackProvider}`)}
                model={settings.fallbackModel ?? ''}
                keyed={keyed(settings.fallbackProvider)}
              />
            ) : (
              <span className="rounded-lg border border-dashed px-2.5 py-1.5 text-xs text-muted">
                {t('status.noFallback')}
              </span>
            )}
          </div>
        </Cell>

        <Cell d={2} icon={<Gauge className="size-4" />} tone="neutral" label={t('status.today')}>
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col">
              <span className="flex items-baseline gap-1">
                <span className="font-mono text-2xl leading-none font-black text-foreground">
                  {todayRequests === null ? t('status.unknown') : <RollingNumber value={todayRequests} />}
                </span>
                <span className="text-xs text-muted">
                  {t('status.unit')} · {t('status.todayRequests')}
                </span>
              </span>
              <span className="mt-1.5 text-xs text-muted tabular-nums">
                {today.data ? t('status.todayChat', { n: today.data.chat.turns }) : t('status.unknown')}
              </span>
            </div>
            <div className="flex h-9 items-end gap-[3px]" aria-hidden>
              {days.map((d, i) => (
                <span
                  key={d.date}
                  className={cn(
                    'm-grow-y w-1.5 rounded-sm',
                    i === days.length - 1 ? 'bg-primary' : 'bg-primary/30',
                  )}
                  style={{ height: `${Math.max(8, (d.n / peak) * 100)}%`, ['--d' as string]: `${i * 40}ms` }}
                />
              ))}
            </div>
            <span className="sr-only">
              {t('status.week', { values: days.map((d) => `${d.date.slice(5)} ${d.n}`).join(', ') })}
            </span>
          </div>
          <span className="mt-1 text-[11px] text-muted tabular-nums">
            {t('status.limits', { advice: settings.dailyLimit, chat: settings.chatDailyLimit })}
          </span>
        </Cell>

        <Cell
          d={3}
          icon={blocked.length ? <ShieldOff className="size-4" /> : <ShieldCheck className="size-4" />}
          tone={blocked.length ? 'warn' : 'on'}
          label={t('status.transfer')}
        >
          <span className="text-sm font-bold text-foreground tabular-nums">
            {t('status.transferCount', { on: allowed, total: settings.divisions.length })}
          </span>
          <ul className="mt-2 flex flex-wrap gap-1">
            {settings.divisions.map((d) => (
              <li
                key={d.code}
                title={d.name}
                className={cn(
                  'flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold',
                  d.externalTransfer
                    ? 'bg-st-accepted/10 text-st-accepted'
                    : 'bg-surface-2 text-muted line-through decoration-1',
                )}
              >
                {d.externalTransfer ? (
                  <ShieldCheck aria-hidden className="size-3" />
                ) : (
                  <ShieldOff aria-hidden className="size-3" />
                )}
                <span aria-hidden>{d.code}</span>
                <span className="sr-only">
                  {d.name} {d.externalTransfer ? t('allowed') : t('blocked')}
                </span>
              </li>
            ))}
          </ul>
          <span className="mt-1.5 text-[11px] text-muted">
            {blocked.length
              ? t('status.blockedList', { names: blocked.map((d) => d.name).join(', ') })
              : t('status.allOpen')}
          </span>
        </Cell>
      </dl>
    </section>
  )
}

const TONE = {
  on: 'bg-st-accepted/12 text-st-accepted',
  off: 'bg-surface-2 text-muted',
  warn: 'bg-st-needs/12 text-st-needs',
  neutral: 'bg-primary/10 text-link',
} as const

function Cell({
  icon,
  label,
  tone,
  d,
  children,
}: {
  icon: ReactNode
  label: string
  tone: keyof typeof TONE
  d: number
  children: ReactNode
}) {
  return (
    <div className="m-fade-up flex min-w-0 flex-col px-5 py-4" style={{ ['--d' as string]: `${d * 70}ms` }}>
      <dt className="mb-2.5 flex items-center gap-2 text-xs font-bold text-muted">
        <span aria-hidden className={cn('grid size-7 place-items-center rounded-lg', TONE[tone])}>
          {icon}
        </span>
        {label}
      </dt>
      <dd className="flex min-w-0 flex-col">{children}</dd>
    </div>
  )
}

function StatusDot({ on, small = false }: { on: boolean; small?: boolean }) {
  const size = small ? 'size-1.5' : 'size-2.5'
  return (
    <span aria-hidden className={cn('relative flex shrink-0', size)}>
      {on && !small ? <span className="m-ping absolute inset-0 rounded-full bg-st-accepted/50" /> : null}
      <span
        className={cn(
          'relative rounded-full',
          size,
          on ? 'bg-st-accepted' : 'border-2 border-muted bg-transparent',
        )}
      />
    </span>
  )
}

function ProviderChip({
  role,
  name,
  model,
  keyed,
}: {
  role: string
  name: string
  model: string
  keyed: boolean
}) {
  const t = useTranslations('advisor.settings.status')
  return (
    <span className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-background/80 px-2.5 py-1.5 ring-1 ring-border">
      <span className="flex items-center gap-1.5 text-[11px] text-muted">
        <span className="font-bold">{role}</span>
        <span
          className={cn(
            'flex items-center gap-0.5 font-bold',
            keyed ? 'text-st-accepted' : 'text-st-rejected',
          )}
        >
          {keyed ? <KeyRound aria-hidden className="size-3" /> : <Lock aria-hidden className="size-3" />}
          {keyed ? t('keyOk') : t('keyMissing')}
        </span>
      </span>
      <span className="truncate text-sm font-bold text-foreground">{name}</span>
      {model ? <span className="truncate font-mono text-[11px] text-muted">{model}</span> : null}
    </span>
  )
}
