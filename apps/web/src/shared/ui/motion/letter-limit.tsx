'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

const R = 9
const C = 2 * Math.PI * R
/** 남은 글자가 이 비율 아래로 내려가면 경고색으로 바꾸고 남은 수를 보인다 */
const WARN = 0.1

/**
 * 글자 수만큼 차오르는 고리(designbookmark "Letter limit"의 움직임을 새로 구현, ADR-0018).
 * 고리는 강성 220·감쇠 24로 따라오고, 한도에 닿으면 한 번 흔들린다. 남은 글자 수는 `text`로 함께 읽힌다(aria-live).
 */
export function LetterLimit({ used, max, text }: { used: number; max: number; text: string }) {
  const ringRef = useRef<SVGCircleElement>(null)
  const [s] = useState(() => spring(Math.min(1, used / max), 220, 24))
  const [list] = useState(() => [s])
  const kick = useSpringLoop(list, () => {
    if (ringRef.current)
      ringRef.current.style.strokeDashoffset = (C * (1 - Math.min(1, Math.max(0, s.x)))).toFixed(2)
  })
  const ratio = used / max
  const left = max - used
  const warn = left <= max * WARN
  const full = left <= 0
  const [shake, setShake] = useState(0)
  const wasFull = useRef(full)
  useEffect(() => {
    s.to(Math.min(1, ratio))
    kick()
    if (full && !wasFull.current) setShake((n) => n + 1)
    wasFull.current = full
  }, [ratio, full, s, kick])

  return (
    <span className="inline-flex items-center gap-2">
      <span
        key={shake}
        className={cn('relative grid size-6 place-items-center', shake > 0 && 'm-otp-shake')}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="size-6 -rotate-90">
          <circle cx="12" cy="12" r={R} fill="none" stroke="var(--border)" strokeWidth={2.5} />
          <circle
            ref={ringRef}
            cx="12"
            cy="12"
            r={R}
            fill="none"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - Math.min(1, ratio))}
            className={cn(
              'transition-[stroke] duration-300',
              full ? 'stroke-danger' : warn ? 'stroke-st-waiver' : 'stroke-primary',
            )}
          />
        </svg>
      </span>
      <span
        aria-live="polite"
        className={cn(
          'text-xs tabular-nums',
          full ? 'font-bold text-danger' : warn ? 'text-st-waiver' : 'text-muted',
        )}
      >
        {text}
      </span>
    </span>
  )
}
