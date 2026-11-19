'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion } from './motion/spring'

const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const STEPS = 8
const BASE_MS = 550
const STAGGER_MS = 30

function seeded(seed: number): () => number {
  let state = seed || 1
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function useFlap(text: string, delay: number, animate: boolean): string[] {
  const finalChars = Array.from(text)
  const [chars, setChars] = useState(finalChars)

  useEffect(() => {
    if (!animate || prefersReducedMotion()) {
      setChars(Array.from(text))
      return
    }
    const target = Array.from(text)
    const random = seeded(Array.from(text).reduce((sum, c) => sum + c.charCodeAt(0), delay))
    const timers: number[] = []
    setChars(target.map((c) => (c === ' ' ? ' ' : POOL.charAt(Math.floor(random() * POOL.length)))))
    target.forEach((finalChar, i) => {
      if (finalChar === ' ') return
      const span = BASE_MS + i * STAGGER_MS
      for (let step = 1; step <= STEPS; step += 1) {
        timers.push(
          window.setTimeout(
            () => {
              const next = step === STEPS ? finalChar : POOL.charAt(Math.floor(random() * POOL.length))
              setChars((list) => list.map((c, j) => (j === i ? next : c)))
            },
            delay + (span * step) / STEPS,
          ),
        )
      }
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [animate, delay, text])

  return chars
}

export function FlapText({
  text,
  tone = 'ink',
  size = 'md',
  delay = 0,
  animate = true,
  decorative = false,
}: {
  text: string
  tone?: 'ink' | 'dim' | 'white'
  size?: 'sm' | 'md' | 'lg'
  delay?: number
  animate?: boolean
  decorative?: boolean
}) {
  const chars = useFlap(text, delay, animate)
  return (
    <span className="inline-flex gap-[3px]" aria-hidden={decorative || undefined}>
      {decorative ? null : <span className="sr-only">{text}</span>}
      {chars.map((char, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            'relative grid place-items-center overflow-hidden rounded-[4px] bg-flap font-mono font-bold leading-none',
            'after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-flap-line',
            size === 'lg' && 'h-16 w-full text-3xl after:h-0.5',
            size === 'md' && 'h-9 w-7 text-lg',
            size === 'sm' && 'h-7 w-5 text-sm',
            tone === 'ink' && 'text-flap-ink',
            tone === 'dim' && 'text-flap-dim',
            tone === 'white' && 'text-white',
          )}
        >
          <span key={char + String(i)} className="m-flap">
            {char === ' ' ? '' : char}
          </span>
        </span>
      ))}
    </span>
  )
}
