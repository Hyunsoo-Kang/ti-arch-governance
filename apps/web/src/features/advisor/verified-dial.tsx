'use client'

import { CircleHelp, ShieldQuestion } from 'lucide-react'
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

const SUPPORT_COLOR: Record<'supported' | 'check' | 'weak', string> = {
  supported: 'bg-st-accepted',
  check: 'bg-st-waiver',
  weak: 'bg-danger',
}

/**
 * 011 인용 뒷받침 요약: 근거 확인률(인용이 실제로 열리는가)과 별개로, 판정한 주장 중 근거 약함·확인 필요 수.
 * 판정이 없으면 그리지 않는다.
 */
export function SupportCounts({
  support,
}: {
  support: { judged: number; weak: number; check: number } | null
}) {
  const t = useTranslations('advisor.result.support')
  if (!support) return null
  const ok = support.judged - support.weak - support.check
  return (
    <div className="flex w-full max-w-xs flex-col gap-1.5">
      <span aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-surface-2">
        {[
          { n: ok, color: SUPPORT_COLOR.supported },
          { n: support.check, color: SUPPORT_COLOR.check },
          { n: support.weak, color: SUPPORT_COLOR.weak },
        ].map((seg, i) =>
          seg.n > 0 ? (
            <span
              key={seg.color}
              className={`m-grow-x h-full ${seg.color}`}
              style={{ width: `${(seg.n / support.judged) * 100}%`, ['--d' as string]: `${i * 100}ms` }}
            />
          ) : null,
        )}
      </span>
      <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted sm:justify-start">
        <span>{t('judged', { n: support.judged })}</span>
        {support.weak > 0 ? (
          <span className="inline-flex items-center gap-1 font-bold text-danger">
            <ShieldQuestion aria-hidden className="size-3" />
            {t('weak', { n: support.weak })}
          </span>
        ) : null}
        {support.check > 0 ? (
          <span className="inline-flex items-center gap-1 font-bold text-st-waiver">
            <CircleHelp aria-hidden className="size-3" />
            {t('check', { n: support.check })}
          </span>
        ) : null}
        {support.weak + support.check === 0 ? <span>{t('allSupported')}</span> : null}
      </p>
    </div>
  )
}

/** 화면 데이터의 주장들에서 뒷받침 요약을 센다(009 결과 화면) */
export function supportOf(
  claims: readonly { support?: { level: 'supported' | 'check' | 'weak' } | null }[],
): { judged: number; weak: number; check: number } | null {
  const levels = claims.flatMap((c) => (c.support ? [c.support.level] : []))
  if (levels.length === 0) return null
  return {
    judged: levels.length,
    weak: levels.filter((l) => l === 'weak').length,
    check: levels.filter((l) => l === 'check').length,
  }
}
