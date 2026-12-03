'use client'

import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { STAGGER_MS } from './goo-geometry'
import { clamp01, prefersReducedMotion } from './spring'

export const MELT_MS = 1050
export const MELT_THRESHOLD = '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140'

export const smoothstep = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

export function meltProgress(elapsedMs: number, index: number, staggerMs = STAGGER_MS): number {
  return smoothstep((elapsedMs - index * staggerMs) / MELT_MS)
}

export interface MeltFrame {
  filter: string
  opacity: number
}

export function meltFrame(f: number): MeltFrame {
  if (f >= 1) return { filter: 'none', opacity: 1 }
  if (f <= 0) return { filter: 'blur(100px)', opacity: 0 }
  return { filter: `blur(${Math.min(8 / f - 8, 100)}px)`, opacity: f ** 0.4 }
}

function paint(el: HTMLElement | null, frame: MeltFrame) {
  if (!el) return
  el.style.filter = frame.filter
  el.style.opacity = String(frame.opacity)
}

/**
 * 원소마다 흐림에서 선명으로 녹아드는 등장을 한 번만 재생한다. 진행 중에만 참을 돌려줘
 * 컨테이너가 알파 문턱 필터를 그때만 건다(정지 상태에서 걸면 글자 가장자리가 깨진다).
 */
export function useMeltIn(parts: readonly RefObject<HTMLElement | null>[]): boolean {
  const [melting, setMelting] = useState(true)
  const partsRef = useRef(parts)
  partsRef.current = parts

  useLayoutEffect(() => {
    const els = partsRef.current.map((r) => r.current)
    if (prefersReducedMotion()) {
      setMelting(false)
      return
    }
    for (const el of els) paint(el, meltFrame(0))
    const total = MELT_MS + (els.length - 1) * STAGGER_MS
    let start: number | null = null
    let frame = requestAnimationFrame(function tick(now) {
      start ??= now
      const elapsed = now - start
      els.forEach((el, i) => paint(el, meltFrame(meltProgress(elapsed, i))))
      if (elapsed < total) frame = requestAnimationFrame(tick)
      else setMelting(false)
    })
    return () => {
      cancelAnimationFrame(frame)
      for (const el of els) paint(el, meltFrame(1))
    }
  }, [])

  return melting
}
