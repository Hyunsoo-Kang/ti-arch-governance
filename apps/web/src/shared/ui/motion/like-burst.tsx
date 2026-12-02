'use client'

import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion, spring, useSpringLoop } from './spring'

/** designbookmark "Like burst" tokens: 눌림 520·13(켬 0.6·속도 9, 끔 0.85·속도 3), 채움 300·26, 점 고리 0.55초 */
const BURST_S = 0.55
/** 제품 색으로 바꾼 점 고리 8개 */
const COLORS = [
  'var(--primary)',
  'var(--st-waiver)',
  'var(--st-accepted)',
  'var(--st-review)',
  'var(--action)',
  'var(--st-needs)',
  'var(--brand)',
  'var(--primary)',
]

/**
 * 누르면 아이콘이 눌렸다 튀며 색이 차고, 작은 점 고리가 퍼진다(designbookmark "Like burst"의 움직임을 새로 구현).
 * `burst=false`(도움 안 됨)는 점 없이 살짝 눌렸다 차기만 한다. aria-pressed 토글 버튼이다.
 */
export function LikeBurst({
  kind,
  pressed,
  label,
  onToggle,
}: {
  kind: 'up' | 'down'
  pressed: boolean
  label: string
  onToggle: () => void
}) {
  const iconRef = useRef<HTMLSpanElement>(null)
  const dotRefs = useRef<(HTMLElement | null)[]>([])
  const burst = kind === 'up'
  const tone = kind === 'up' ? 'var(--primary)' : 'var(--danger, var(--st-rejected))'
  const [s] = useState(() => ({ press: spring(1, 520, 13), fill: spring(pressed ? 1 : 0, 300, 26) }))
  const [list] = useState(() => [s.press, s.fill])
  const clock = useRef<{ start: number; frame: number | null }>({ start: -1, frame: null })

  const render = useCallback(() => {
    const icon = iconRef.current
    if (!icon) return
    const q = s.press.x
    // 눌릴 때 옆으로 퍼지고 세로로 납작해진다
    icon.style.transform = `scale(${(q * (2 - Math.min(q, 1.15))).toFixed(4)},${q.toFixed(4)})`
    const f = Math.min(1, Math.max(0, s.fill.x))
    icon.style.setProperty('--fill', `${(f * 100).toFixed(1)}%`)
    icon.style.color = f > 0.5 ? tone : ''
  }, [s, tone])
  const kick = useSpringLoop(list, render)

  // 점 고리: 빠르게 나가다 느려지며 작아지고 흐려진다(0.55초, 3차 감속)
  const drawBurst = useCallback(() => {
    const t = (performance.now() - clock.current.start) / 1000
    const k = Math.min(1, t / BURST_S)
    const e = 1 - (1 - k) ** 3
    dotRefs.current.forEach((el, i) => {
      if (!el) return
      const a = (i / COLORS.length) * Math.PI * 2 + 0.2
      const r = 10 + e * (16 + (i % 2) * 5)
      el.style.opacity = k >= 1 ? '0' : (1 - k * k).toFixed(3)
      el.style.transform = `translate(${(Math.cos(a) * r).toFixed(2)}px,${(Math.sin(a) * r).toFixed(2)}px) scale(${(1 - 0.7 * k).toFixed(3)})`
    })
    clock.current.frame = k < 1 ? requestAnimationFrame(drawBurst) : null
  }, [])

  useEffect(
    () => () => {
      if (clock.current.frame !== null) cancelAnimationFrame(clock.current.frame)
    },
    [],
  )

  const shown = useRef(pressed)
  useEffect(() => {
    if (shown.current === pressed) return
    shown.current = pressed
    s.fill.to(pressed ? 1 : 0)
    if (pressed) {
      s.press.x = 0.6
      s.press.v = 9
    } else {
      s.press.x = 0.85
      s.press.v = 3
    }
    kick()
    if (pressed && burst && !prefersReducedMotion()) {
      clock.current.start = performance.now()
      if (clock.current.frame === null) clock.current.frame = requestAnimationFrame(drawBurst)
    }
  }, [pressed, burst, s, kick, drawBurst])

  const Icon = kind === 'up' ? ThumbsUp : ThumbsDown
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn(
        'relative grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--primary)]',
      )}
    >
      {burst ? (
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 size-0">
          {COLORS.map((color, i) => (
            <i
              key={i}
              ref={(el) => {
                dotRefs.current[i] = el
              }}
              className="absolute -top-[2.5px] -left-[2.5px] block size-[5px] rounded-full will-change-transform"
              style={{ background: color, opacity: 0 }}
            />
          ))}
        </span>
      ) : null}
      <span
        ref={iconRef}
        aria-hidden
        className="grid place-items-center will-change-transform"
        style={{ ['--fill' as string]: pressed ? '100%' : '0%', color: pressed ? tone : undefined }}
      >
        <Icon
          className="size-4 [&_path]:fill-[color-mix(in_srgb,currentColor_var(--fill),transparent)]"
          strokeWidth={1.9}
        />
      </span>
    </button>
  )
}
