'use client'

import { type ComponentProps, type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

export type LoadingState = 'idle' | 'loading' | 'success'

const CIRCLE = 48
const TICK_LENGTH = 22

export function LoadingButton({
  state,
  children,
  successLabel,
  width = 'full',
  className,
  disabled,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & {
  state: LoadingState
  children: ReactNode
  successLabel: string
  width?: 'full' | number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const spinRef = useRef<HTMLSpanElement>(null)
  const doneRef = useRef<HTMLSpanElement>(null)
  const tickRef = useRef<SVGPathElement>(null)
  const angle = useRef(0)

  const s = useMemo(
    () => ({
      w: spring(1, 300, 22),
      label: spring(1, 400, 30),
      spin: spring(0, 300, 28),
      done: spring(0, 220, 20),
      green: spring(0, 200, 30),
      tick: spring(0, 120, 20),
    }),
    [],
  )
  const all = useMemo(() => Object.values(s), [s])

  const render = useCallback(() => {
    const box = boxRef.current
    const button = buttonRef.current
    if (!box || !button) return
    const full = width === 'full' ? box.clientWidth : width
    button.style.width = `${(CIRCLE + (full - CIRCLE) * Math.min(Math.max(0, s.w.x), 1)).toFixed(2)}px`
    const g = Math.min(Math.max(s.green.x, 0), 1)
    button.style.backgroundColor =
      g > 0.01 ? `color-mix(in srgb, var(--st-accepted) ${(g * 100).toFixed(1)}%, var(--action))` : ''
    if (labelRef.current) {
      labelRef.current.style.opacity = Math.min(Math.max(s.label.x, 0), 1).toFixed(3)
      labelRef.current.style.transform = `translateY(${((1 - s.label.x) * 14).toFixed(2)}px)`
    }
    if (spinRef.current) {
      angle.current = (angle.current + 9) % 360
      const p = Math.min(Math.max(s.spin.x, 0), 1.2)
      spinRef.current.style.opacity = Math.min(p, 1).toFixed(3)
      spinRef.current.style.transform = `rotate(${angle.current}deg) scale(${(0.6 + 0.4 * p).toFixed(3)})`
    }
    if (doneRef.current) {
      doneRef.current.style.opacity = Math.min(Math.max(s.done.x, 0), 1).toFixed(3)
      doneRef.current.style.transform = `translateY(${((1 - s.done.x) * 12).toFixed(2)}px)`
    }
    if (tickRef.current) {
      tickRef.current.style.strokeDashoffset = (
        TICK_LENGTH *
        (1 - Math.min(Math.max(s.tick.x, 0), 1))
      ).toFixed(2)
    }
  }, [s, width])
  const kick = useSpringLoop(all, render)

  useEffect(() => {
    const timers: number[] = []
    if (state === 'loading') {
      s.label.to(0)
      s.w.to(0)
      s.spin.to(1)
      s.done.to(0)
      s.green.to(0)
      s.tick.to(0)
    } else if (state === 'success') {
      s.spin.to(0)
      s.w.to(1)
      s.green.to(1)
      s.done.to(1)
      timers.push(
        window.setTimeout(() => {
          s.tick.to(1)
          kick()
        }, 150),
      )
    } else {
      s.done.to(0)
      s.green.to(0)
      s.tick.to(0)
      s.spin.to(0)
      s.w.to(1)
      timers.push(
        window.setTimeout(() => {
          s.label.to(1)
          kick()
        }, 120),
      )
    }
    kick()
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [kick, s, state])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new ResizeObserver(() => render())
    observer.observe(box)
    return () => observer.disconnect()
  }, [render])

  useEffect(() => {
    if (state !== 'loading') return
    const id = window.setInterval(() => render(), 16)
    return () => window.clearInterval(id)
  }, [render, state])

  return (
    <div ref={boxRef} className={cn('flex min-w-0 justify-center', width === 'full' && 'w-full', className)}>
      <button
        ref={buttonRef}
        {...props}
        disabled={disabled || state !== 'idle'}
        aria-busy={state === 'loading'}
        className={cn(
          'relative h-12 shrink-0 overflow-hidden rounded-full bg-action text-base font-bold text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-default disabled:hover:brightness-100 aria-disabled:opacity-50',
          // 진짜 비활성(조건 미충족)일 때만 흐리게. 처리 중·완료는 그대로 보인다
          disabled && state === 'idle' && 'opacity-45',
        )}
        style={{ width: width === 'full' ? '100%' : width }}
      >
        <span
          ref={labelRef}
          aria-hidden={state === 'success'}
          className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {children}
        </span>
        <span
          ref={spinRef}
          aria-hidden
          className="absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6 rounded-full opacity-0"
          style={{
            background: 'conic-gradient(from 0deg, transparent 0 10%, white 85%, transparent 85%)',
            mask: 'radial-gradient(circle closest-side, transparent 68%, #000 72%)',
          }}
        />
        <span
          ref={doneRef}
          aria-hidden={state !== 'success'}
          className="absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap opacity-0"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              ref={tickRef}
              d="M5 12.5l4.5 4.5L19 7.5"
              strokeDasharray={TICK_LENGTH}
              strokeDashoffset={TICK_LENGTH}
            />
          </svg>
          {successLabel}
        </span>
      </button>
      <span className="sr-only" aria-live="polite">
        {state === 'success' ? successLabel : ''}
      </span>
    </div>
  )
}
