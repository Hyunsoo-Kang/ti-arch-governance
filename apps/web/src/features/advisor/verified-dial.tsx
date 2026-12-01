'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'

const R = 52
const C = 2 * Math.PI * R

/** 근거 확인률 다이얼(FR-007): 확인된 인용 ÷ AI가 낸 인용. 그림은 장식, 같은 값을 글로도 읽는다 */
export function VerifiedDial({ verified, total }: { verified: number; total: number }) {
  const t = useTranslations('advisor.result')
  const rate = total > 0 ? verified / total : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(rate)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1000)
      setShown(rate * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rate])
  const tone =
    total === 0
      ? 'var(--muted)'
      : rate >= 0.9
        ? 'var(--st-accepted)'
        : rate >= 0.6
          ? 'var(--st-waiver)'
          : 'var(--danger)'
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg aria-hidden viewBox="0 0 128 128" className="size-32 -rotate-90">
        <circle cx="64" cy="64" r={R} fill="none" stroke="var(--border)" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={R}
          fill="none"
          stroke={tone}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - shown)}
        />
      </svg>
      <figcaption className="-mt-[5.25rem] mb-10 flex flex-col items-center">
        <span className="text-2xl font-black text-foreground tabular-nums">
          {total > 0 ? `${Math.round(shown * 100)}%` : '—'}
        </span>
        <span className="text-[11px] font-bold text-muted">{t('dial')}</span>
      </figcaption>
    </figure>
  )
}
