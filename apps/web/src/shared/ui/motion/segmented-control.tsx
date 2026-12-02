'use client'

import { type KeyboardEvent, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

export interface Segment<T extends string> {
  value: T
  label: string
  disabled?: boolean
  /** 고르면 아래에 바뀌어 나타나는 설명 */
  caption?: string
}

/**
 * 강조가 스프링 하나로 미끄러지며 속도만큼 넓고 납작해지는 세그먼트(designbookmark "Segmented control"의 움직임을 새로 구현, ADR-0018).
 * - 위치·너비: 강성 380·감쇠 30
 * - 찌그러짐: 위치 속도 2000px/s에서 가로 +12%·세로 −14%
 * 고른 항목에 `caption`이 있으면 아래 설명이 흐려졌다 맺히며 바뀐다. 방향키로 옮기는 radiogroup이다.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
  tone = 'action',
  className,
}: {
  label: string
  value: T
  options: readonly Segment<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  tone?: 'action' | 'soft'
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLSpanElement>(null)
  const [springs] = useState(() => ({ x: spring(0, 380, 30), w: spring(0, 380, 30) }))
  const [list] = useState(() => [springs.x, springs.w])
  const placed = useRef(false)

  const render = useCallback(() => {
    const mark = markRef.current
    if (!mark) return
    const squash = Math.min(1, Math.abs(springs.x.v) / 2000)
    mark.style.width = `${Math.max(0, springs.w.x).toFixed(2)}px`
    mark.style.transform = `translateX(${springs.x.x.toFixed(2)}px) scale(${(1 + squash * 0.12).toFixed(3)}, ${(1 - squash * 0.14).toFixed(3)})`
  }, [springs])
  const kick = useSpringLoop(list, render)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const measure = (animate: boolean) => {
      const el = root.querySelector<HTMLElement>('[aria-checked="true"]')
      if (!markRef.current) return
      markRef.current.style.opacity = el ? '1' : '0'
      if (!el) return
      if (animate && placed.current) {
        springs.x.to(el.offsetLeft)
        springs.w.to(el.offsetWidth)
        kick()
      } else {
        springs.x.snap(el.offsetLeft)
        springs.w.snap(el.offsetWidth)
        render()
      }
      placed.current = true
    }
    measure(true)
    const observer = new ResizeObserver(() => measure(false))
    observer.observe(root)
    return () => observer.disconnect()
  }, [value, springs, kick, render])

  const enabled = options.filter((o) => !o.disabled)
  const move = (event: KeyboardEvent, step: number) => {
    event.preventDefault()
    const i = enabled.findIndex((o) => o.value === value)
    const next = enabled[(i + step + enabled.length) % enabled.length]
    if (!next) return
    onChange(next.value)
    rootRef.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus()
  }
  const caption = options.find((o) => o.value === value)?.caption

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        ref={rootRef}
        role="radiogroup"
        aria-label={label}
        className="relative flex max-w-full self-start overflow-x-auto rounded-full border bg-surface p-1 [scrollbar-width:none]"
      >
        <span
          ref={markRef}
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1 bottom-1 left-0 rounded-full opacity-0 will-change-transform',
            tone === 'action' ? 'bg-action shadow-sm' : 'border border-primary/30 bg-background shadow-sm',
          )}
        />
        {options.map((o) => {
          const on = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              data-value={o.value}
              aria-checked={on}
              disabled={o.disabled}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(event, 1)
                if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(event, -1)
              }}
              className={cn(
                'relative z-10 shrink-0 rounded-full font-bold whitespace-nowrap transition-colors duration-300',
                'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--primary)]',
                'disabled:cursor-not-allowed disabled:opacity-40',
                size === 'sm' ? 'h-7 px-3 text-xs' : 'h-8 px-4 text-sm',
                on
                  ? tone === 'action'
                    ? 'text-white'
                    : 'text-brand'
                  : 'text-muted enabled:hover:text-foreground',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {caption ? (
        <p key={value} className="m-word text-xs leading-relaxed text-muted" aria-live="polite">
          {caption}
        </p>
      ) : null}
    </div>
  )
}
