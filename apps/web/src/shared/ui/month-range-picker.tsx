'use client'

import { CalendarRange, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'

/** 연-월 문자열(YYYY-MM). 비어 있으면 '' */
export type YearMonth = string

const pad = (n: number) => String(n).padStart(2, '0')
const ym = (year: number, month: number): YearMonth => `${year}-${pad(month)}`
const parse = (value: YearMonth) => {
  const [y, m] = value.split('-').map(Number)
  return y && m ? { year: y, month: m } : null
}
export const formatYearMonth = (value: YearMonth) => {
  const p = parse(value)
  return p ? `${p.year}.${pad(p.month)}` : ''
}

/** 시작 월에서 n개월 뒤(끝 월 포함) */
function plus(value: YearMonth, months: number): YearMonth {
  const p = parse(value)
  if (!p) return value
  const index = p.year * 12 + (p.month - 1) + months - 1
  return ym(Math.floor(index / 12), (index % 12) + 1)
}

/**
 * 월 범위 달력: 시작 월을 누르고 끝 월을 누른다. 마우스를 올리면 범위가 미리 칠해지고, 해를 넘기면 판이 미끄러진다.
 * 값은 연-월(YYYY-MM) 문자열이며 끝 월은 비워 둘 수 있다.
 */
export function MonthRangePicker({
  label,
  start,
  end,
  onChange,
  disabled,
}: {
  label: string
  start: YearMonth
  end: YearMonth
  onChange: (next: { start: YearMonth; end: YearMonth }) => void
  disabled?: boolean
}) {
  const t = useTranslations('monthRange')
  const now = new Date()
  const today = ym(now.getFullYear(), now.getMonth() + 1)
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(() => parse(start)?.year ?? now.getFullYear())
  const [slide, setSlide] = useState<'left' | 'right' | null>(null)
  const [hover, setHover] = useState<YearMonth | null>(null)
  // 시작만 고르고 끝을 기다리는 중
  const picking = start !== '' && end === ''

  const go = (step: number) => {
    setSlide(step > 0 ? 'right' : 'left')
    setYear((y) => y + step)
  }
  const pick = (value: YearMonth) => {
    if (!start || (start && end)) onChange({ start: value, end: '' })
    else if (value < start) onChange({ start: value, end: '' })
    else {
      onChange({ start, end: value })
      window.setTimeout(() => setOpen(false), 260)
    }
  }
  const rangeEnd = end || (picking && hover && hover >= start ? hover : '')
  const inRange = (value: YearMonth) => start !== '' && rangeEnd !== '' && value > start && value < rangeEnd
  const months = Array.from({ length: 12 }, (_, i) => ym(year, i + 1))
  const spanLabel = (() => {
    const s = parse(start)
    const e = parse(end)
    if (!s || !e) return null
    return t('months', { n: (e.year - s.year) * 12 + (e.month - s.month) + 1 })
  })()

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(
            'group flex h-14 w-full items-center gap-3 rounded-xl border bg-background px-3 text-left transition-all',
            'hover:border-primary/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none',
            open && 'border-primary ring-2 ring-primary/20',
          )}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-brand transition-transform group-hover:scale-105">
            <CalendarRange aria-hidden className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[11px] font-medium text-muted">{label}</span>
            <span className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums">
              <span className={start ? 'text-foreground' : 'text-muted/70'}>
                {formatYearMonth(start) || t('start')}
              </span>
              <span aria-hidden className="h-px w-5 bg-muted/50" />
              <span className={end ? 'text-foreground' : 'text-muted/70'}>
                {formatYearMonth(end) || t('end')}
              </span>
            </span>
          </span>
          {spanLabel ? (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-brand">
              {spanLabel}
            </span>
          ) : null}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          className="z-50 w-[300px] rounded-2xl border bg-surface p-4 shadow-card outline-none data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-95"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label={t('prevYear')}
              onClick={() => go(-1)}
              className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <span
              key={year}
              aria-live="polite"
              className="font-mono text-base font-black text-brand tabular-nums animate-in fade-in"
            >
              {year}
            </span>
            <button
              type="button"
              aria-label={t('nextYear')}
              onClick={() => go(1)}
              className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>
          <p className="mt-1 text-center text-[11px] text-muted">{picking ? t('pickEnd') : t('pickStart')}</p>

          <div
            key={year}
            role="grid"
            aria-label={t('grid', { year })}
            onMouseLeave={() => setHover(null)}
            className={cn(
              'mt-3 grid grid-cols-3 gap-y-1.5 duration-300 motion-safe:animate-in motion-safe:fade-in',
              slide === 'right' && 'motion-safe:slide-in-from-right-6',
              slide === 'left' && 'motion-safe:slide-in-from-left-6',
            )}
          >
            {months.map((value, i) => {
              const isStart = value === start
              const isEnd = value === rangeEnd && rangeEnd !== ''
              const band =
                inRange(value) ||
                ((isStart || isEnd) && start !== '' && rangeEnd !== '' && start !== rangeEnd)
              const col = i % 3
              return (
                <div
                  key={value}
                  className={cn(
                    'relative flex h-10 items-center justify-center',
                    band && 'bg-primary/10',
                    band && isStart && 'rounded-l-full',
                    band && isEnd && 'rounded-r-full',
                    band && !isStart && col === 0 && 'rounded-l-lg',
                    band && !isEnd && col === 2 && 'rounded-r-lg',
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={isStart || isEnd}
                    aria-label={t('month', { year, month: i + 1 })}
                    onMouseEnter={() => setHover(value)}
                    onFocus={() => setHover(value)}
                    onClick={() => pick(value)}
                    className={cn(
                      'relative z-10 h-9 w-16 rounded-full text-sm font-bold transition-all duration-200',
                      isStart || isEnd
                        ? 'scale-105 bg-primary text-white shadow-card'
                        : 'text-foreground hover:bg-primary/15',
                      value === today && !isStart && !isEnd && 'ring-1 ring-primary/50 ring-inset',
                      picking && value < start && 'text-muted/50',
                    )}
                  >
                    {t('monthShort', { month: i + 1 })}
                  </button>
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t pt-3">
            {[3, 6, 12].map((n) => (
              <button
                key={n}
                type="button"
                disabled={!start}
                onClick={() => {
                  onChange({ start, end: plus(start, n) })
                  window.setTimeout(() => setOpen(false), 200)
                }}
                className="h-7 rounded-full border px-2.5 text-[11px] font-bold text-muted transition-colors hover:border-primary hover:text-brand disabled:opacity-40"
              >
                {t('months', { n })}
              </button>
            ))}
            {start || end ? (
              <button
                type="button"
                onClick={() => onChange({ start: '', end: '' })}
                className="ml-auto inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-muted hover:text-danger"
              >
                <X aria-hidden className="size-3" />
                {t('clear')}
              </button>
            ) : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
