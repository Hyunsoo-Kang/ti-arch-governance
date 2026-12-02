'use client'

import { type ReactNode, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'

const R = 40
const C = 2 * Math.PI * R

/**
 * 원형 계기: 0에서 값까지 호가 차오른다. 가운데 글은 children으로 받는다.
 * 그림은 장식이고 화면 읽기에는 label 한 줄로 읽힌다.
 */
export function RingGauge({
  ratio,
  label,
  tone = 'text-primary',
  className,
  children,
}: {
  /** 0~1, 없으면 빈 호 */
  ratio: number | null
  label: string
  tone?: string
  className?: string
  children?: ReactNode
}) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(ratio ?? 0))
    return () => window.cancelAnimationFrame(id)
  }, [ratio])
  const clamped = Math.max(0, Math.min(1, shown))
  return (
    <figure role="img" aria-label={label} className={cn('relative grid place-items-center', className)}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        {Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * 2 * Math.PI
          const inner = i % 10 === 0 ? 45 : 46.5
          return (
            <line
              key={i}
              x1={(50 + Math.cos(a) * 48.5).toFixed(2)}
              y1={(50 + Math.sin(a) * 48.5).toFixed(2)}
              x2={(50 + Math.cos(a) * inner).toFixed(2)}
              y2={(50 + Math.sin(a) * inner).toFixed(2)}
              className="stroke-muted opacity-40"
              strokeWidth={0.8}
            />
          )
        })}
        <circle cx={50} cy={50} r={R} fill="none" className="stroke-surface-2" strokeWidth={7} />
        <circle
          cx={50}
          cy={50}
          r={R}
          fill="none"
          stroke="currentColor"
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - clamped)}
          className={cn(
            'transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none',
            clamped === 0 && 'opacity-0',
            tone,
          )}
        />
      </svg>
      <span aria-hidden className="absolute inset-0 grid place-items-center text-center">
        {children}
      </span>
    </figure>
  )
}
