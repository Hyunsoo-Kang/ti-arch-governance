'use client'

import { Handshake } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { AdviceStage } from './advice-sections'

/** 사전영업 요청 표시(047). RFP는 기본이라 표시하지 않는다 */
export function StageBadge({ stage, className }: { stage: AdviceStage; className?: string }) {
  const t = useTranslations('advisor.stage')
  if (stage !== 'presales') return null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 text-[11px] font-black whitespace-nowrap text-st-needs',
        className,
      )}
    >
      <Handshake aria-hidden className="size-3" />
      {t('presales')}
    </span>
  )
}
