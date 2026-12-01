'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'
import { GRADE_TONE, type Grade, rateText } from './detail-badges'

const VIEW = 140
const R = 58
const C = 2 * Math.PI * R
const TICKS = 50
const DURATION_MS = 1200

const easeOut = (x: number) => 1 - (1 - x) ** 3

/**
 * 원형 준수율 다이얼(006 FR-031·FR-032): 마운트 때 0에서 준수율까지 호가 차오르고 숫자가 함께 오른다.
 * 통과 기준선(passThreshold)은 바깥 눈금 표시로 보인다. 동작 줄이기 설정이면 바로 최종 값을 그린다.
 * 그림은 장식이고, 같은 내용을 글(준수율·등급·기준)로도 읽는다.
 */
export function ScoreDial({
  rate,
  grade,
  passThreshold,
  size = 'lg',
  className,
}: {
  /** 천분율(875 = 87.5%), 판정 대상이 없으면 null */
  rate: number | null
  grade: Grade | null
  /** 천분율 기준(900 = 90%) */
  passThreshold?: number | undefined
  size?: 'lg' | 'sm'
  className?: string
}) {
  const t = useTranslations('compliance.detail.dial')
  const tg = useTranslations('compliance.detail.grade')
  const target = rate ?? 0
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION_MS)
      setShown(Math.round(target * easeOut(p)))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])

  const tone = grade ? GRADE_TONE[grade] : 'text-muted'
  const offset = C * (1 - shown / 1000)
  const thresholdAngle = passThreshold !== undefined ? (passThreshold / 1000) * 360 : null
  const lit = Math.round((shown / 1000) * TICKS)
  const big = size === 'lg'
  const summary =
    rate === null
      ? t('summaryNone')
      : t('summary', {
          rate: rateText(rate),
          grade: grade ? tg(grade) : tg('none'),
        }) + (passThreshold !== undefined ? ` ${t('threshold', { rate: rateText(passThreshold) })}` : '')

  return (
    <figure className={cn('relative inline-grid shrink-0 place-items-center', className)}>
      <svg aria-hidden viewBox={`0 0 ${VIEW} ${VIEW}`} className={cn(big ? 'size-40' : 'size-20', tone)}>
        <g transform={`rotate(-90 ${VIEW / 2} ${VIEW / 2})`}>
          {Array.from({ length: TICKS }, (_, i) => {
            const a = (i / TICKS) * 2 * Math.PI
            const r1 = R + 8
            const r2 = R + (i % 5 === 0 ? 13 : 11)
            return (
              <line
                key={i}
                x1={VIEW / 2 + r1 * Math.cos(a)}
                y1={VIEW / 2 + r1 * Math.sin(a)}
                x2={VIEW / 2 + r2 * Math.cos(a)}
                y2={VIEW / 2 + r2 * Math.sin(a)}
                stroke="currentColor"
                strokeWidth={1.2}
                strokeLinecap="round"
                className={cn('transition-opacity duration-300', i < lit ? 'opacity-70' : 'opacity-15')}
              />
            )
          })}
          <circle
            cx={VIEW / 2}
            cy={VIEW / 2}
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth={10}
            className="opacity-12"
          />
          <circle
            cx={VIEW / 2}
            cy={VIEW / 2}
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={rate === null ? C : offset}
          />
          {thresholdAngle !== null ? (
            <line
              x1={VIEW / 2 + (R - 9) * Math.cos((thresholdAngle * Math.PI) / 180)}
              y1={VIEW / 2 + (R - 9) * Math.sin((thresholdAngle * Math.PI) / 180)}
              x2={VIEW / 2 + (R + 15) * Math.cos((thresholdAngle * Math.PI) / 180)}
              y2={VIEW / 2 + (R + 15) * Math.sin((thresholdAngle * Math.PI) / 180)}
              className="stroke-foreground"
              strokeWidth={2}
              strokeLinecap="round"
            />
          ) : null}
        </g>
      </svg>
      <span aria-hidden className="absolute inset-0 grid place-content-center text-center">
        <span
          className={cn(
            'leading-none font-black tracking-tight text-foreground tabular-nums',
            big ? 'text-3xl' : 'text-sm',
          )}
        >
          {rate === null ? '—' : (shown / 10).toFixed(1)}
          {rate === null ? null : <span className={cn(big ? 'text-base' : 'text-[10px]')}>%</span>}
        </span>
        {big ? (
          <span className={cn('mt-1.5 text-xs font-black', tone)}>{grade ? tg(grade) : tg('none')}</span>
        ) : null}
      </span>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}
