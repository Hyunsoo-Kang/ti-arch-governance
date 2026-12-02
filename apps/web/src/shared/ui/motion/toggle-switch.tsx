'use client'

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

/** 손잡이 지름과 안쪽 여백(px). 트랙 44×24 */
const KNOB = 18
const PAD = 3
const TRAVEL = 44 - KNOB - PAD * 2
/** 속도에 비례해 늘어나는 최대 길이(px) */
const MAX_STRETCH = 9

/**
 * 켤 때 손잡이가 목적지 쪽으로 늘어났다가 자리를 잡는 스위치(designbookmark "Toggle switch"의 움직임을 새로 구현, ADR-0018).
 * - 위치: 강성 420·감쇠 26
 * - 늘어남: 위치 스프링의 속도에서 얻는다(빠를수록 길고 납작하다). 움직이는 방향의 앞쪽 끝이 먼저 나간다.
 * 트랙 색은 위치를 따라 섞인다. 역할은 `switch`라 화면 낭독기에 "켬/끔"으로 읽힌다.
 */
export function ToggleSwitch({
  checked,
  disabled = false,
  label,
  onCheckedChange,
  className,
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onCheckedChange: (next: boolean) => void
  className?: string
}) {
  const trackRef = useRef<HTMLButtonElement>(null)
  const knobRef = useRef<HTMLSpanElement>(null)
  const [pos] = useState(() => spring(checked ? 1 : 0, 420, 26))
  const [list] = useState(() => [pos])
  const [initial] = useState(() => ({ on: checked ? '100%' : '0%', left: checked ? TRAVEL : 0 }))

  const render = useCallback(() => {
    const track = trackRef.current
    const knob = knobRef.current
    if (!track || !knob) return
    const p = Math.min(1, Math.max(0, pos.x))
    const stretch = Math.min(MAX_STRETCH, Math.abs(pos.v) * 1.6)
    const right = pos.v > 0
    // 오른쪽으로 갈 때는 오른쪽 끝이, 왼쪽으로 갈 때는 왼쪽 끝이 먼저 나간다(트랙 밖으로는 나가지 않는다)
    const left = Math.max(0, Math.min(TRAVEL, p * TRAVEL - (right ? 0 : stretch)))
    const width = Math.min(KNOB + stretch, TRAVEL + KNOB - left)
    knob.style.transform = `translateX(${left.toFixed(2)}px) scaleY(${(1 - stretch / 60).toFixed(3)})`
    knob.style.width = `${width.toFixed(2)}px`
    track.style.setProperty('--sw-on', `${(p * 100).toFixed(1)}%`)
  }, [pos])
  const kick = useSpringLoop(list, render)

  const shown = useRef(checked)
  useEffect(() => {
    if (shown.current === checked) return
    shown.current = checked
    pos.to(checked ? 1 : 0)
    kick()
  }, [checked, pos, kick])

  return (
    <button
      ref={trackRef}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      style={{ '--sw-on': initial.on } as CSSProperties}
      className={cn(
        'relative h-6 w-11 shrink-0 cursor-pointer rounded-full p-0',
        'bg-[color-mix(in_srgb,var(--primary)_var(--sw-on,0%),var(--surface-2))]',
        'shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
        'disabled:cursor-not-allowed disabled:opacity-45',
        'before:absolute before:-inset-1.5 before:content-[""]',
        className,
      )}
    >
      <span
        ref={knobRef}
        aria-hidden
        className="absolute top-[3px] left-[3px] block h-[18px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] will-change-transform"
        style={{ width: KNOB, transform: `translateX(${initial.left}px)` }}
      />
    </button>
  )
}
