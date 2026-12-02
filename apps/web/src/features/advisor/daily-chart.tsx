'use client'

import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { percent } from './ai-admin-shared'

export interface DailyPoint {
  date: string
  requests: number
  verifiedRate: number | null
}

/** 1·2·5×10ⁿ 가운데 값보다 크거나 같은 가장 작은 눈금 */
function niceMax(n: number) {
  if (n <= 4) return 4
  const p = 10 ** Math.floor(Math.log10(n))
  const m = [1, 2, 2.5, 5, 10].find((k) => k * p >= n) ?? 10
  return m * p
}

/**
 * 일별 요청(막대, 왼쪽 축)과 근거 확인률(선, 오른쪽 축 0~100%).
 * 마우스를 올리거나 차트에 초점을 두고 방향키로 날을 옮기면 말풍선이 뜬다. 화면 낭독기용 표를 함께 둔다.
 */
export function DailyChart({ points }: { points: DailyPoint[] }) {
  const t = useTranslations('advisor.metrics')
  const [active, setActive] = useState<number | null>(null)
  const n = points.length
  const peak = Math.max(0, ...points.map((p) => p.requests))
  const total = points.reduce((s, p) => s + p.requests, 0)
  const top = niceMax(peak)
  const step = Math.max(1, Math.ceil(n / 6))
  const ticks = points
    .map((p, i) => ({ i, label: p.date.slice(5).replace('-', '.') }))
    .filter(({ i }) => i % step === 0 || i === n - 1)
    .filter(({ i }, k, list) => i === n - 1 || (list[k + 1]?.i ?? n) - i >= step * 0.6)
  // 확인률 선: 값이 빈 날에서 끊는다
  const segments: string[] = []
  let current: string[] = []
  points.forEach((p, i) => {
    if (p.verifiedRate === null) {
      if (current.length) segments.push(current.join(' '))
      current = []
      return
    }
    current.push(
      `${current.length ? 'L' : 'M'}${(i + 0.5).toFixed(2)} ${(100 - p.verifiedRate * 100).toFixed(2)}`,
    )
  })
  if (current.length) segments.push(current.join(' '))

  const describe = (p: DailyPoint) =>
    t('dayValue', { date: p.date, n: p.requests, rate: fmt(percent(p.verifiedRate)) })
  const onKey = (event: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -n, End: n }
    const delta = keys[event.key]
    if (delta === undefined) return
    event.preventDefault()
    setActive((a) => Math.min(n - 1, Math.max(0, (a ?? (delta > 0 ? -1 : n)) + delta)))
  }
  const hot = active === null ? null : points[active]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-primary" />
          {t('legendRequests')}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 rounded-full bg-st-waiver" />
          {t('legendVerified')}
        </span>
        <span className="ml-auto tabular-nums">{t('chartSummary', { days: n, total, max: peak })}</span>
      </div>

      <div className="grid grid-cols-[2rem_minmax(0,1fr)_2.25rem] gap-x-2">
        {/* 왼쪽 축(건) */}
        <div aria-hidden className="relative h-52 text-right text-[10px] text-muted tabular-nums">
          {[1, 0.5, 0].map((f) => (
            <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
              {Math.round(top * f)}
            </span>
          ))}
        </div>

        <div
          role="group"
          tabIndex={0}
          aria-label={`${t('daily')} — ${t('chartSummary', { days: n, total, max: peak })}`}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          onMouseLeave={() => setActive(null)}
          className="relative h-52 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]"
        >
          {[0, 0.5, 1].map((f) => (
            <span
              key={f}
              aria-hidden
              className={cn(
                'absolute inset-x-0 border-t',
                f === 1 ? 'border-border' : 'border-dashed border-border/70',
              )}
              style={{ top: `${f * 100}%` }}
            />
          ))}
          <ol aria-hidden className={cn('absolute inset-0 flex items-end', n > 45 ? 'gap-px' : 'gap-1')}>
            {points.map((p, i) => (
              <li
                key={p.date}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  'relative flex h-full flex-1 items-end justify-center rounded-sm transition-colors duration-150',
                  active === i && 'bg-primary/8',
                )}
              >
                <span
                  className={cn(
                    'm-grow-y block w-full max-w-6 rounded-t-[3px] transition-colors duration-200',
                    active === i ? 'bg-primary' : active === null ? 'bg-primary/75' : 'bg-primary/40',
                  )}
                  style={{
                    height: p.requests ? `max(2px, ${(p.requests / top) * 100}%)` : '0',
                    ['--d' as string]: `${Math.min(i * 12, 500)}ms`,
                  }}
                />
              </li>
            ))}
          </ol>
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            viewBox={`0 0 ${Math.max(1, n)} 100`}
            preserveAspectRatio="none"
          >
            {segments.map((d) => (
              <path
                key={d}
                d={d}
                pathLength={1}
                fill="none"
                stroke="var(--st-waiver)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="m-draw"
                style={{ ['--d' as string]: '300ms' }}
              />
            ))}
          </svg>
          {hot && active !== null ? (
            <>
              {hot.verifiedRate !== null ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-st-waiver"
                  style={{ left: `${((active + 0.5) / n) * 100}%`, top: `${100 - hot.verifiedRate * 100}%` }}
                />
              ) : null}
              <div
                aria-hidden
                className={cn(
                  'pointer-events-none absolute top-1 z-10 flex flex-col gap-0.5 rounded-lg bg-navy px-2.5 py-1.5 text-[11px] whitespace-nowrap text-white shadow-card',
                  active / n < 0.2 ? '' : active / n > 0.8 ? '-translate-x-full' : '-translate-x-1/2',
                )}
                style={{ left: `${((active + 0.5) / n) * 100}%` }}
              >
                <span className="font-bold">{hot.date}</span>
                <span className="tabular-nums">
                  {t('legendRequests')} {t('count', { n: hot.requests })} · {t('verified')}{' '}
                  {fmt(percent(hot.verifiedRate))}
                </span>
              </div>
            </>
          ) : null}
          <span className="sr-only" aria-live="polite">
            {hot ? describe(hot) : ''}
          </span>
        </div>

        {/* 오른쪽 축(확인률) */}
        <div aria-hidden className="relative h-52 text-[10px] text-st-waiver tabular-nums">
          {[1, 0.5, 0].map((f) => (
            <span key={f} className="absolute left-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
              {f * 100}%
            </span>
          ))}
        </div>

        {/* 아래 축(날짜) */}
        <div aria-hidden className="relative col-start-2 mt-2 h-4 text-[10px] text-muted tabular-nums">
          {ticks.map(({ i, label }) => (
            <span
              key={i}
              className={cn(
                'absolute top-0 whitespace-nowrap',
                i === 0 ? '' : i === n - 1 ? '-translate-x-full' : '-translate-x-1/2',
              )}
              style={{ left: i === 0 ? 0 : i === n - 1 ? '100%' : `${((i + 0.5) / n) * 100}%` }}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>{t('chartTable')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('date')}</th>
            <th scope="col">{t('legendRequests')}</th>
            <th scope="col">{t('verified')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{p.date}</th>
              <td>{p.requests}</td>
              <td>{fmt(percent(p.verifiedRate))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const fmt = (v: number | null) => (v === null ? '—' : `${v}%`)
