'use client'

import { CalendarDays, CalendarRange, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Popover } from 'radix-ui'
import { type ReactNode, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { kstToday } from '@/shared/lib/datetime'
import { Calendar } from './calendar'
import { endAfterMonths, formatDay, type IsoDay, spanDays, toDate, toIso } from './day'

/** Field가 넘겨 주는 연결 속성(라벨·오류 문구) — 트리거 버튼에 그대로 단다 */
type FieldProps = { id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string | undefined }

const POPOVER =
  'z-50 max-w-[calc(100vw-16px)] rounded-2xl border bg-surface p-4 shadow-card outline-none data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-95'

const CHIP =
  'h-7 rounded-full border px-2.5 text-[11px] font-bold text-muted transition-colors hover:border-primary hover:text-brand disabled:opacity-40'

/** 640px 이상이면 두 달을 나란히, 좁은 화면(모바일)은 한 달 */
function useWide(): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 640px)')
    const sync = () => setWide(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return wide
}

function Trigger({
  open,
  icon,
  field,
  disabled,
  children,
}: {
  open: boolean
  icon: ReactNode
  field: FieldProps
  disabled?: boolean | undefined
  children: ReactNode
}) {
  return (
    <Popover.Trigger asChild disabled={disabled}>
      <button
        type="button"
        {...field}
        className={cn(
          'group flex h-12 w-full min-w-0 items-center gap-2.5 rounded-lg border bg-background px-3 text-left transition-all',
          'hover:border-muted focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger',
          open && 'border-primary ring-3 ring-primary/15',
        )}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-brand transition-transform group-hover:scale-105">
          {icon}
        </span>
        {children}
      </button>
    </Popover.Trigger>
  )
}

function Footer({
  onToday,
  onClear,
  children,
}: {
  onToday?: () => void
  onClear?: (() => void) | undefined
  children?: ReactNode
}) {
  const t = useTranslations('datePicker')
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t pt-3">
      {onToday ? (
        <button type="button" onClick={onToday} className={CHIP}>
          {t('today')}
        </button>
      ) : null}
      {children}
      {onClear ? (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-muted hover:text-danger"
        >
          <X aria-hidden className="size-3" />
          {t('clear')}
        </button>
      ) : null}
    </div>
  )
}

/** 날짜 하나. 값은 'YYYY-MM-DD', 비우면 '' */
export function DatePicker({
  value,
  onChange,
  placeholder,
  min,
  disabled,
  ...field
}: FieldProps & {
  value: IsoDay
  onChange: (value: IsoDay) => void
  placeholder?: string
  /** 이보다 앞선 날은 고르지 못한다 */
  min?: IsoDay | undefined
  disabled?: boolean
}) {
  const t = useTranslations('datePicker')
  const [open, setOpen] = useState(false)
  const selected = toDate(value)
  const minDate = min ? toDate(min) : undefined
  const pick = (day: IsoDay) => {
    onChange(day)
    setOpen(false)
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Trigger
        open={open}
        field={field}
        disabled={disabled}
        icon={<CalendarDays aria-hidden className="size-4" />}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate font-mono text-sm font-bold tabular-nums',
            !selected && 'font-sans font-normal text-muted',
          )}
        >
          {selected ? formatDay(value) : (placeholder ?? t('pick'))}
        </span>
      </Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} collisionPadding={8} className={POPOVER}>
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected ?? minDate}
            disabled={minDate ? { before: minDate } : undefined}
            onSelect={(date) => (date ? pick(toIso(date)) : undefined)}
            autoFocus
          />
          <Footer onToday={() => pick(kstToday())} onClear={value ? () => pick('') : undefined} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export type DayRange = { start: IsoDay; end: IsoDay }

/** 기간(시작일~종료일)을 한 달력에서. 첫 클릭이 시작, 두 번째가 종료 */
export function DateRangePicker({
  value,
  onChange,
  disabled,
  ...field
}: FieldProps & {
  value: DayRange
  onChange: (value: DayRange) => void
  disabled?: boolean
}) {
  const t = useTranslations('datePicker')
  const wide = useWide()
  const [open, setOpen] = useState(false)
  const from = toDate(value.start)
  const to = toDate(value.end)
  const days = spanDays(value.start, value.end)
  const close = () => window.setTimeout(() => setOpen(false), 220)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Trigger
        open={open}
        field={field}
        disabled={disabled}
        icon={<CalendarRange aria-hidden className="size-4" />}
      >
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 font-mono text-sm font-bold tabular-nums">
          <span className={from ? 'text-foreground' : 'font-sans font-normal text-muted'}>
            {from ? formatDay(value.start) : t('start')}
          </span>
          <span aria-hidden className="h-px w-4 bg-muted/50" />
          <span className={to ? 'text-foreground' : 'font-sans font-normal text-muted'}>
            {to ? formatDay(value.end) : t('end')}
          </span>
        </span>
        {days ? (
          <span className="hidden shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-brand sm:inline">
            {t('days', { n: days })}
          </span>
        ) : null}
      </Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} collisionPadding={8} className={POPOVER}>
          <p className="mb-2 text-center text-[11px] text-muted">
            {from && !to ? t('pickEnd') : t('pickStart')}
          </p>
          <Calendar
            mode="range"
            numberOfMonths={wide ? 2 : 1}
            selected={{ from, to }}
            defaultMonth={from}
            onSelect={(range, day) => {
              // 둘 다 고른 상태에서 다시 누르면 새 기간의 시작으로 — 라이브러리 기본(가까운 끝을 옮김)보다 예측하기 쉽다
              if (from && to) {
                onChange({ start: toIso(day), end: '' })
                return
              }
              const start = range?.from ? toIso(range.from) : ''
              const end = range?.to && range.to.getTime() !== range.from?.getTime() ? toIso(range.to) : ''
              onChange({ start, end })
              if (start && end) close()
            }}
            autoFocus
          />
          <Footer onClear={value.start || value.end ? () => onChange({ start: '', end: '' }) : undefined}>
            {[3, 6, 12].map((n) => (
              <button
                key={n}
                type="button"
                disabled={!from}
                onClick={() => {
                  onChange({ start: value.start, end: endAfterMonths(value.start, n) ?? '' })
                  close()
                }}
                className={CHIP}
              >
                {t('months', { n })}
              </button>
            ))}
          </Footer>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
