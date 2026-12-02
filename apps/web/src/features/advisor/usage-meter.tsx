'use client'

import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'

/** 오늘 사용한 권고 수(FR-024). 숫자는 굴러 바뀌고 막대는 한도에 가까울수록 경고색이 된다 */
export function UsageMeter({ used, limit, className }: { used: number; limit: number; className?: string }) {
  const t = useTranslations('advisor.new')
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0
  const tone = ratio >= 1 ? 'bg-danger' : ratio >= 0.8 ? 'bg-st-waiver' : 'bg-primary'
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-muted">{t('usageLabel')}</span>
        <span className="flex items-baseline gap-1">
          <span className="font-mono text-lg font-black text-foreground">
            <RollingNumber value={used} />
          </span>
          <span className="text-xs text-muted tabular-nums">{t('usageOf', { limit })}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={t('usage', { used, limit })}
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={limit}
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className={cn(
            'h-full origin-left rounded-full transition-[transform,background-color] duration-700 ease-out',
            tone,
          )}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  )
}
