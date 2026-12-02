'use client'

import { Minus, Plus } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from './rolling-number'

/** 누르고 있으면 380ms 뒤부터 반복하고, 반복할수록 빨라져 40ms까지 줄어든다 */
const FIRST_REPEAT_MS = 380
const MIN_REPEAT_MS = 40

/**
 * 숫자가 자리마다 위아래로 굴러 바뀌는 스테퍼(designbookmark "Number stepper"의 움직임을 새로 구현, ADR-0018).
 * 늘리면 새 숫자가 아래에서, 줄이면 위에서 들어온다(RollingNumber의 자리별 스프링). 버튼을 누르고 있으면 반복한다.
 * 가운데 값은 spinbutton이라 방향키·PageUp/PageDown·Home/End로도 바꾼다.
 */
export function NumberStepper({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  decreaseLabel,
  increaseLabel,
  onChange,
  className,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  decreaseLabel: string
  increaseLabel: string
  onChange: (value: number) => void
  className?: string
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  const latest = useRef({ value, onChange })
  latest.current = { value, onChange }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])

  const nudge = (delta: number) => {
    const next = clamp(latest.current.value + delta)
    if (next !== latest.current.value) latest.current.onChange(next)
    return next
  }
  const hold = (delta: number) => {
    stop()
    nudge(delta)
    const repeat = (wait: number) => {
      timer.current = setTimeout(() => {
        const next = nudge(delta)
        if (next === min || next === max) {
          stop()
          return
        }
        repeat(Math.max(MIN_REPEAT_MS, wait * 0.85))
      }, wait)
    }
    repeat(FIRST_REPEAT_MS)
  }
  const keys = (event: KeyboardEvent) => {
    const map: Record<string, number> = {
      ArrowUp: step,
      ArrowRight: step,
      ArrowDown: -step,
      ArrowLeft: -step,
      PageUp: step * 10,
      PageDown: -step * 10,
    }
    if (event.key in map) {
      event.preventDefault()
      nudge(map[event.key] ?? 0)
    } else if (event.key === 'Home') {
      event.preventDefault()
      onChange(min)
    } else if (event.key === 'End') {
      event.preventDefault()
      onChange(max)
    }
  }

  const button = (delta: number, text: string, disabled: boolean) => (
    <button
      type="button"
      aria-label={text}
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        hold(delta)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          nudge(delta)
        }
      }}
      className={cn(
        'grid size-9 place-items-center rounded-full text-muted transition-[transform,color,background-color] duration-150',
        'enabled:hover:bg-surface-2 enabled:hover:text-foreground enabled:active:scale-90',
        'focus-visible:outline-2 focus-visible:outline-[var(--primary)]',
        'disabled:opacity-35',
      )}
    >
      {delta < 0 ? <Minus aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
    </button>
  )

  return (
    <div className={cn('inline-flex items-center gap-1 rounded-full border bg-background p-1', className)}>
      {button(-step, decreaseLabel, value <= min)}
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={unit ? `${value}${unit}` : String(value)}
        onKeyDown={keys}
        className="flex min-w-16 items-baseline justify-center gap-0.5 rounded-lg px-2 font-mono text-lg font-black text-foreground focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
      >
        <RollingNumber value={value} />
        {unit ? (
          <span aria-hidden className="font-sans text-xs font-bold text-muted">
            {unit}
          </span>
        ) : null}
      </div>
      {button(step, increaseLabel, value >= max)}
    </div>
  )
}
