'use client'

import { type ClipboardEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

export type OtpStatus = 'idle' | 'checking' | 'verified' | 'error'

const LENGTH = 6
const GAP = 8
const MAX_BOX = 52
const BOXES = [0, 1, 2, 3, 4, 5] as const

export function OtpCode({
  label,
  hint,
  error,
  value,
  status,
  verifiedLabel,
  onChange,
  autoFocus = true,
}: {
  label: string
  hint: string
  error?: string | undefined
  value: string
  status: OtpStatus
  verifiedLabel: string
  onChange: (value: string) => void
  autoFocus?: boolean
}) {
  const id = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const boxRefs = useRef<(HTMLDivElement | null)[]>([])
  const digitRefs = useRef<(HTMLSpanElement | null)[]>([])
  const okRef = useRef<HTMLDivElement>(null)
  const shown = useRef<string[]>(['', '', '', '', '', ''])
  const [focused, setFocused] = useState(false)
  const [shaking, setShaking] = useState(false)

  const s = useMemo(
    () => ({
      merge: spring(0, 260, 24),
      green: spring(0, 220, 28),
      drops: BOXES.map(() => spring(0, 520, 16)),
      fades: BOXES.map(() => spring(0, 400, 28)),
      active: BOXES.map(() => spring(0, 300, 26)),
    }),
    [],
  )
  const all = useMemo(() => [s.merge, s.green, ...s.drops, ...s.fades, ...s.active], [s])

  const render = useCallback(() => {
    const width = wrapRef.current?.clientWidth ?? 320
    const box = Math.min(MAX_BOX, (width - GAP * (LENGTH - 1)) / LENGTH)
    const m = Math.min(Math.max(s.merge.x, 0), 1)
    const gap = GAP * (1 - m)
    const total = box * LENGTH + gap * (LENGTH - 1)
    const left0 = (width - total) / 2
    const g = Math.min(Math.max(s.green.x, 0), 1)
    BOXES.forEach((i) => {
      const el = boxRefs.current[i]
      const digit = digitRefs.current[i]
      if (!el || !digit) return
      el.style.left = `${(left0 + i * (box + gap)).toFixed(2)}px`
      el.style.width = `${(box + (i < LENGTH - 1 ? GAP * m + 1 : 0)).toFixed(2)}px`
      const r = 12 * (1 - m)
      el.style.borderRadius =
        i === 0 ? `12px ${r}px ${r}px 12px` : i === LENGTH - 1 ? `${r}px 12px 12px ${r}px` : `${r}px`
      const a = Math.min(Math.max(s.active[i]?.x ?? 0, 0), 1)
      el.style.backgroundColor =
        g > 0.01
          ? `color-mix(in srgb, var(--st-accepted) ${(g * 100).toFixed(1)}%, var(--surface))`
          : `color-mix(in srgb, var(--sky) ${(a * 100).toFixed(1)}%, var(--surface))`
      el.style.borderColor = g > 0.01 ? 'transparent' : a > 0.5 ? 'var(--primary)' : ''
      digit.style.opacity = (Math.min(Math.max(s.fades[i]?.x ?? 0, 0), 1) * (1 - g)).toFixed(3)
      digit.style.transform = `translateY(${(s.drops[i]?.x ?? 0).toFixed(2)}px)`
    })
    if (okRef.current) {
      okRef.current.style.opacity = Math.min(Math.max(s.green.x * 1.6 - 0.5, 0), 1).toFixed(3)
      okRef.current.style.transform = `translateY(${((1 - g) * 8).toFixed(2)}px)`
    }
  }, [s])
  const kick = useSpringLoop(all, render)

  useEffect(() => {
    BOXES.forEach((i) => {
      const next = value.charAt(i)
      const before = shown.current[i]
      if (next && next !== before) {
        const el = digitRefs.current[i]
        if (el) el.textContent = next
        s.drops[i]?.snap(-14).to(0)
        s.fades[i]?.snap(0).to(1)
      } else if (!next) {
        s.fades[i]?.to(0)
      }
      shown.current[i] = next
      s.active[i]?.to(status !== 'verified' && focused && i === Math.min(value.length, LENGTH - 1) ? 1 : 0)
    })
    kick()
  }, [focused, kick, s, status, value])

  useEffect(() => {
    const timers: number[] = []
    if (status === 'verified') {
      timers.push(
        window.setTimeout(() => {
          s.merge.to(1)
          kick()
        }, 200),
      )
      timers.push(
        window.setTimeout(() => {
          s.green.to(1)
          kick()
        }, 480),
      )
    } else {
      s.merge.to(0)
      s.green.to(0)
      kick()
    }
    if (status === 'error') setShaking(true)
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [kick, s, status])

  useEffect(() => {
    const observer = new ResizeObserver(() => render())
    if (wrapRef.current) observer.observe(wrapRef.current)
    return () => observer.disconnect()
  }, [render])

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH)
    if (digits.length === LENGTH) {
      event.preventDefault()
      onChange(digits)
    }
  }

  const messageId = `${id}-msg`
  const caretAt = Math.min(value.length, LENGTH - 1)
  const verified = status === 'verified'

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-bold text-foreground">
        {label}
      </label>
      <div
        ref={wrapRef}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setShaking(false)
        }}
        className={cn('relative h-14', shaking && 'm-otp-shake')}
      >
        {BOXES.map((i) => (
          <div
            key={i}
            ref={(el) => {
              boxRefs.current[i] = el
            }}
            aria-hidden
            className="absolute top-0 grid h-14 place-items-center border border-border bg-surface text-2xl font-bold text-foreground tabular-nums"
          >
            <span
              ref={(el) => {
                digitRefs.current[i] = el
              }}
              className="block opacity-0"
            />
            {focused && status !== 'verified' && i === caretAt && !value.charAt(i) ? (
              <span className="m-caret-idle absolute top-4 left-1/2 -ml-px h-6 w-0.5 rounded-full bg-primary" />
            ) : null}
          </div>
        ))}
        <div
          ref={okRef}
          aria-hidden={status !== 'verified'}
          className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-base font-bold text-white opacity-0"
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
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          {verifiedLabel}
        </div>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, LENGTH))}
          onPaste={onPaste}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          readOnly={status === 'verified' || status === 'checking'}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={LENGTH}
          autoFocus={autoFocus}
          aria-invalid={Boolean(error)}
          aria-describedby={verified ? undefined : messageId}
          className="absolute inset-0 z-10 size-full cursor-text opacity-0"
        />
      </div>
      {verified ? null : (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={cn('text-xs', error ? 'text-danger' : 'text-muted')}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
