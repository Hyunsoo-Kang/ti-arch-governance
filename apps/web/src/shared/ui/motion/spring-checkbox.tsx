'use client'

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

/** 체크 표시·일부 선택 줄의 그리기 길이(대시 길이보다 조금 길게 잡아 끝이 남지 않게 한다) */
const STROKE = 18
const CHECK = 'M6 12.5l4 4L18 8'
const DASH = 'M7 12h10'
/** 상자가 차고 나서 체크가 그려지기 시작하는 시점 */
const DRAW_DELAY_MS = 80

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * 튀어 오르며 채워지는 체크박스(designbookmark "Checkbox list"의 움직임을 새로 구현, ADR-0018).
 * - 채움: 강성 300·감쇠 24
 * - 튀어 오름: 강성 520·감쇠 13. 0.7(켬)·0.85(끔)에서 속도 5로 출발한다.
 * - 체크 그리기: 강성 160·감쇠 20, 80ms 늦게 시작한다.
 * 일부만 골랐을 때는 체크 대신 가로줄을 그리고 `aria-checked="mixed"`로 읽힌다.
 */
export function SpringCheckbox({
  checked,
  indeterminate = false,
  disabled = false,
  label,
  onCheckedChange,
  className,
}: {
  checked: boolean
  indeterminate?: boolean
  disabled?: boolean
  label: string
  onCheckedChange: (next: boolean) => void
  className?: string
}) {
  const mixed = indeterminate && !checked
  const on = checked || mixed
  const boxRef = useRef<HTMLButtonElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const [springs] = useState(() => ({
    fill: spring(on ? 1 : 0, 300, 24),
    pop: spring(1, 520, 13),
    draw: spring(on ? 1 : 0, 160, 20),
  }))
  const [list] = useState(() => [springs.fill, springs.pop, springs.draw])
  // 첫 모양만 속성으로 두고 이후는 스프링이 그린다(속성이 바뀌면 React가 움직임 도중 값을 덮어쓴다)
  const [initial] = useState(() => ({ fill: on ? '100%' : '0%', offset: on ? 0 : STROKE }))

  const render = useCallback(() => {
    const box = boxRef.current
    const path = pathRef.current
    if (!box || !path) return
    box.style.setProperty('--cb-fill', `${(clamp01(springs.fill.x) * 100).toFixed(1)}%`)
    box.style.transform = `scale(${springs.pop.x.toFixed(4)})`
    path.style.strokeDashoffset = (STROKE * (1 - clamp01(springs.draw.x))).toFixed(2)
  }, [springs])
  const kick = useSpringLoop(list, render)

  const shown = useRef({ on, mixed })
  useEffect(() => {
    const before = shown.current
    shown.current = { on, mixed }
    if (before.on === on && before.mixed === mixed) {
      render()
      return
    }
    const { fill, pop, draw } = springs
    if (before.on !== on) {
      fill.to(on ? 1 : 0)
      pop.x = on ? 0.7 : 0.85
      pop.v = 5
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    if (on) {
      // 체크 ↔ 가로줄로 바뀌면 새 모양을 처음부터 다시 그린다
      if (before.on) draw.snap(0)
      timer = setTimeout(() => {
        draw.to(1)
        kick()
      }, DRAW_DELAY_MS)
    } else draw.to(0)
    kick()
    return () => clearTimeout(timer)
  }, [on, mixed, springs, render, kick])

  return (
    <button
      ref={boxRef}
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      style={{ '--cb-fill': initial.fill } as CSSProperties}
      className={cn(
        'relative grid size-5 shrink-0 cursor-pointer place-items-center rounded-[6px] border-[1.5px] p-0 will-change-transform',
        'bg-[color-mix(in_srgb,var(--primary)_var(--cb-fill,0%),var(--background))]',
        'border-[color-mix(in_srgb,var(--primary)_var(--cb-fill,0%),var(--muted))]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
        'disabled:cursor-not-allowed disabled:opacity-45',
        // 커서·손가락이 닿는 범위를 상자보다 넓힌다
        'before:absolute before:-inset-2 before:content-[""]',
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-3.5 overflow-visible">
        <path
          ref={pathRef}
          d={mixed ? DASH : CHECK}
          fill="none"
          stroke="var(--primary-fg)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={STROKE}
          strokeDashoffset={initial.offset}
        />
      </svg>
    </button>
  )
}
