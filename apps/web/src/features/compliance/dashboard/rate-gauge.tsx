'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatRate } from './grade-marks'

const R = 80
const ARC = Math.PI * R

/**
 * 평균 준수율 게이지: 반원 호가 0에서 값까지 차오르고, 통과 기준 눈금이 함께 선다.
 * 숫자는 글로 함께 보이며, 화면 읽기에는 aria-label 한 줄로 읽힌다(그림은 장식).
 */
export function RateGauge({
  rate,
  label,
  caption,
  tone = 'text-cyan',
}: {
  /** 천분율(875 = 87.5%), 없으면 null */
  rate: number | null
  label: string
  caption?: string
  tone?: string
}) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(rate ?? 0))
    return () => window.cancelAnimationFrame(id)
  }, [rate])
  const ratio = Math.max(0, Math.min(1, shown / 1000))

  return (
    <figure role="img" aria-label={`${label} ${formatRate(rate)}`} className="relative w-full max-w-[260px]">
      <svg viewBox="0 0 200 116" className="w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="cmp-gauge" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.55" />
            <stop offset="100%" stopColor="currentColor" />
          </linearGradient>
        </defs>
        {/* 눈금 */}
        {Array.from({ length: 11 }, (_, i) => {
          const a = Math.PI * (1 - i / 10)
          const x1 = 100 + Math.cos(a) * (R + 10)
          const y1 = 100 - Math.sin(a) * (R + 10)
          const x2 = 100 + Math.cos(a) * (R + (i % 5 === 0 ? 17 : 14))
          const y2 = 100 - Math.sin(a) * (R + (i % 5 === 0 ? 17 : 14))
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              className="stroke-current opacity-35"
              strokeWidth={i % 5 === 0 ? 1.6 : 1}
            />
          )
        })}
        <path
          d={`M ${100 - R} 100 A ${R} ${R} 0 0 1 ${100 + R} 100`}
          fill="none"
          className="stroke-current opacity-15"
          strokeWidth={14}
          strokeLinecap="round"
        />
        <g className={tone}>
          <path
            d={`M ${100 - R} 100 A ${R} ${R} 0 0 1 ${100 + R} 100`}
            fill="none"
            stroke="url(#cmp-gauge)"
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={ARC}
            strokeDashoffset={ARC * (1 - ratio)}
            className="transition-[stroke-dashoffset] duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          />
          {rate === null ? null : (
            <g
              style={{ transform: `rotate(${ratio * 180}deg)`, transformOrigin: '100px 100px' }}
              className="transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            >
              <circle r={9} cx={100 - R} cy={100} className="fill-current opacity-30" />
              <circle r={5} cx={100 - R} cy={100} className="fill-white" />
            </g>
          )}
        </g>
      </svg>
      <figcaption className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className={cn('m-value-roll text-4xl leading-none font-black tabular-nums')}>
          {formatRate(rate)}
        </span>
        {caption ? <span className="mt-1 text-[11px] tracking-[0.2em] opacity-70">{caption}</span> : null}
      </figcaption>
    </figure>
  )
}
