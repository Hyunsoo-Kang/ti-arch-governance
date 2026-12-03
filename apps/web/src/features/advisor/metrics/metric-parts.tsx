'use client'

import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'

/** 0~100 고리. 장식이며 값은 옆 글자가 알린다 */
export function Ring({ value, hue, size = 44 }: { value: number | null; hue: string; size?: number }) {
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
export function Band({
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

export function BigCount({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="font-mono text-3xl leading-none font-black text-foreground">
        <RollingNumber value={value} />
      </span>
      <span className="mt-1 text-[11px] text-muted">{label}</span>
    </div>
  )
}

export function RateBar({ label, value, tone }: { label: string; value: number | null; tone?: 'danger' }) {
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

export function ReasonList({ title, items }: { title: string; items: { label: string; n: number }[] }) {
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
