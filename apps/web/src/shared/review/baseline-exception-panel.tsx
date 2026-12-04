'use client'

import { REASON_MAX } from '@tig/rules'
import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { ReviewArea } from './review-area'

/** 기준선과 어긋난 항목 하나. requirementKey는 후보의 meets와 같은 값(서버가 정한다) */
export interface BaselineConflict {
  citation: string
  technology: string
  /** 요건 설명(예: "TA · 금융 아키텍트") */
  requirement: string
  requirementKey: string
}

export interface BaselineRequirement {
  key: string
  requirement: string
}

/** 어긋남마다 요건이 생기고, 같은 기준선의 어긋남은 요건 하나로 묶인다 */
export function requirementsOf(conflicts: readonly BaselineConflict[]): BaselineRequirement[] {
  const byKey = new Map(conflicts.map((c) => [c.requirementKey, c.requirement]))
  return [...byKey].map(([key, requirement]) => ({ key, requirement }))
}

/** ADR 검토 요청: 기준선 예외 사유와 그 기준선 쪽 검토자 요건 */
export function BaselineExceptionPanel({
  area,
  conflicts,
  met,
  reachable,
  candidatesLoaded,
  reason,
  onReason,
}: {
  area: ReviewArea
  conflicts: readonly BaselineConflict[]
  /** 고른 검토자가 채운 요건 키 */
  met: ReadonlySet<string>
  /** 후보 중 누군가가 채울 수 있는 요건 키 */
  reachable: ReadonlySet<string>
  candidatesLoaded: boolean
  reason: string
  onReason: (next: string) => void
}) {
  const t = useTranslations(`${area}.review.request.exception`)
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-st-needs/40 bg-st-needs/6 p-3">
      <p className="text-sm font-bold text-st-needs">{t('title')}</p>
      <ul className="flex flex-col gap-1 text-xs">
        {conflicts.map((c) => (
          <li key={c.citation} className="flex flex-wrap gap-x-2">
            <span className="font-mono font-bold">{c.citation}</span>
            <span>{c.technology}</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1 text-xs" aria-label={t('requirements')}>
        {requirementsOf(conflicts).map((r) => (
          <li
            key={r.key}
            className={cn(
              'inline-flex items-center gap-1.5 font-bold',
              met.has(r.key) ? 'text-st-accepted' : 'text-st-needs',
            )}
          >
            {met.has(r.key) ? (
              <Check aria-hidden className="size-3.5" />
            ) : (
              <span aria-hidden className="size-3.5 rounded-full border-2 border-current" />
            )}
            <span className="font-mono">{r.key}</span> — {r.requirement}
            <span className="font-medium">
              ·{' '}
              {met.has(r.key)
                ? t('met')
                : candidatesLoaded && !reachable.has(r.key)
                  ? t('nobody')
                  : t('needed')}
            </span>
          </li>
        ))}
      </ul>
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('reason')}
        <textarea
          rows={3}
          maxLength={REASON_MAX}
          value={reason}
          onChange={(event) => onReason(event.target.value)}
          className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] leading-6 text-foreground focus:border-primary focus:outline-none"
        />
      </label>
    </div>
  )
}
