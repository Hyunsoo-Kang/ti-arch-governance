'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { NumberStepper } from '@/shared/ui/motion/number-stepper'

/** 한도 한 줄: 스테퍼 + 허용 범위 안에서 지금 값의 위치(저장된 값은 눈금으로)와 오늘 전사 사용량 */
export function LimitRow({
  icon,
  label,
  hint,
  value,
  saved,
  max,
  usage,
  decreaseLabel,
  increaseLabel,
  onChange,
}: {
  icon: ReactNode
  label: string
  hint: string
  value: number
  saved: number
  max: number
  usage: string | null
  decreaseLabel: string
  increaseLabel: string
  onChange: (value: number) => void
}) {
  const t = useTranslations('advisor.settings')
  const at = (n: number) => `${((n - 1) / (max - 1)) * 100}%`
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-background px-4 py-3.5 ring-1 ring-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted"
          >
            {icon}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-bold text-foreground">{label}</span>
            <span className="text-xs text-muted">{hint}</span>
          </span>
        </span>
        <NumberStepper
          label={label}
          value={value}
          min={1}
          max={max}
          unit={t('perDay')}
          decreaseLabel={decreaseLabel}
          increaseLabel={increaseLabel}
          onChange={onChange}
        />
      </div>
      <div aria-hidden className="relative h-1.5 rounded-full bg-surface-2">
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: at(value) }}
        />
        {saved !== value ? (
          <span
            className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/60"
            style={{ left: at(saved) }}
          />
        ) : null}
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-[11px] text-muted tabular-nums">
        <span>
          {t('range', { min: 1, max })}
          {saved !== value ? ` · ${t('savedAt', { n: saved })}` : ''}
        </span>
        {usage ? <span className="font-bold text-foreground">{usage}</span> : null}
      </div>
    </div>
  )
}
