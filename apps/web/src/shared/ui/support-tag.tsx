'use client'

import { CircleHelp, ShieldQuestion } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'

export type SupportLevel = 'supported' | 'check' | 'weak'

/**
 * 011 인용 뒷받침 표시: 인용 내용이 주장을 뒷받침할 확률이 낮으면 "근거 약함", 애매하면 "확인 필요".
 * 뒷받침되면 아무것도 그리지 않는다. 확률은 마우스·키보드 초점으로 여는 말풍선과 화면 읽기 글로 알린다.
 */
export function SupportTag({
  level,
  probability,
  model,
  className,
}: {
  level: SupportLevel
  probability: number
  model?: string | undefined
  className?: string
}) {
  const t = useTranslations('support')
  const id = useId()
  if (level === 'supported') return null
  const pct = Math.round(probability * 100)
  const weak = level === 'weak'
  const Icon = weak ? ShieldQuestion : CircleHelp
  return (
    <span className={cn('group/support relative inline-flex', className)}>
      <span
        tabIndex={0}
        aria-describedby={id}
        className={cn(
          'inline-flex cursor-help items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-none font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          weak ? 'bg-danger/10 text-danger' : 'bg-st-waiver/12 text-st-waiver',
        )}
      >
        <Icon aria-hidden className="size-3" />
        {t(level)}
      </span>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-0 z-30 mb-1.5 w-60 translate-y-1 rounded-xl bg-foreground px-3 py-2 text-[11px] leading-relaxed font-medium text-background opacity-0 shadow-card transition-[opacity,translate] duration-150 group-focus-within/support:visible group-focus-within/support:translate-y-0 group-focus-within/support:opacity-100 group-hover/support:visible group-hover/support:translate-y-0 group-hover/support:opacity-100"
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-background/25">
            <span
              className={cn('block h-full rounded-full', weak ? 'bg-danger' : 'bg-st-waiver')}
              style={{ width: `${Math.max(3, pct)}%` }}
            />
          </span>
          <span className="font-mono font-black tabular-nums">{pct}%</span>
        </span>
        <span className="mt-1 block">{t('hint', { pct })}</span>
        {model ? <span className="mt-0.5 block font-mono text-[10px] opacity-70">{model}</span> : null}
      </span>
    </span>
  )
}
