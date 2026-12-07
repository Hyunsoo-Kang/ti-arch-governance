'use client'

import { useCallback, useEffect, useRef } from 'react'

export class Spring {
  v = 0
  t: number

  constructor(
    public x: number,
    public k = 400,
    public c = 30,
  ) {
    this.t = x
  }

  to(target: number): this {
    this.t = target
    return this
  }

  snap(value: number): this {
    this.x = value
    this.t = value
    this.v = 0
    return this
  }

  tune(k: number, c: number): this {
    this.k = k
    this.c = prefersReducedMotion() ? 2 * Math.sqrt(k) : c
    return this
  }

  step(dt: number): void {
    const a = -this.k * (this.x - this.t) - this.c * this.v
    this.v += a * dt
    this.x += this.v * dt
  }

  get resting(): boolean {
    return Math.abs(this.x - this.t) < 0.01 && Math.abs(this.v) < 0.01
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export function spring(x: number, k = 400, c = 30): Spring {
  return new Spring(x).tune(k, c)
}

const SUBSTEPS = 4
const MAX_DT = 1 / 30

/**
 * 스프링을 rAF로 굴린다. `springs`는 배열이나 그때그때 묶음을 돌려주는 함수 — 돌고 있는 루프도 늘 최신 묶음을 굴린다
 * (도는 중에 스프링이 바뀌면 옛 묶음만 굴리고 새 묶음은 멈춘 채 남던 것, 033)
 */
export function useSpringLoop(
  springs: readonly Spring[] | (() => readonly Spring[]),
  render: () => void,
): () => void {
  const frame = useRef<number | null>(null)
  const last = useRef(0)
  const renderRef = useRef(render)
  renderRef.current = render
  const springsRef = useRef(springs)
  springsRef.current = springs

  const tick = useCallback((now: number) => {
    const dt = Math.min((now - last.current) / 1000, MAX_DT)
    last.current = now
    const current = springsRef.current
    const springs = typeof current === 'function' ? current() : current
    for (let i = 0; i < SUBSTEPS; i += 1) for (const s of springs) s.step(dt / SUBSTEPS)
    renderRef.current()
    if (springs.every((s) => s.resting)) {
      for (const s of springs) s.snap(s.t)
      renderRef.current()
      frame.current = null
      return
    }
    frame.current = requestAnimationFrame(tick)
  }, [])

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    },
    [],
  )

  return useCallback(() => {
    if (frame.current !== null) return
    last.current = performance.now()
    frame.current = requestAnimationFrame(tick)
  }, [tick])
}
