'use client'

import { useRef } from 'react'
import { cn } from '@/shared/lib/cn'

export function WordRoll({ text, className }: { text: string; className?: string }) {
  const previous = useRef(text)
  const before = previous.current
  previous.current = text
  const chars = Array.from(text)
  const old = Array.from(before)

  return (
    <span className={cn('inline-flex tabular-nums', className)}>
      <span className="sr-only">{text}</span>
      {chars.map((char, i) => {
        const was = old[i]
        const changed = was !== undefined && was !== char
        return (
          <span key={i} aria-hidden className="relative inline-block overflow-hidden">
            <span
              key={`${char}-${changed ? text : ''}`}
              className={cn('inline-block', changed && 'm-roll-in')}
            >
              {char === ' ' ? ' ' : char}
            </span>
            {changed ? (
              <span key={`out-${text}`} className="m-roll-out absolute inset-x-0 top-0 inline-block">
                {was === ' ' ? ' ' : was}
              </span>
            ) : null}
          </span>
        )
      })}
    </span>
  )
}

export function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds}초`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
