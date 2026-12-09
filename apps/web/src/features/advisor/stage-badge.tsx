'use client'

import { FilePenLine, FileText, Handshake, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { AdviceStage } from './advice-sections'

/** 단계마다 한 가지 색·아이콘 — 결과 화면 머리·여정·요약 표지가 같은 색을 쓴다(047) */
export const STAGE_META: Record<
  AdviceStage,
  { Icon: LucideIcon; tag: string; text: string; fill: string; ring: string }
> = {
  presales: {
    Icon: Handshake,
    tag: 'bg-st-needs/12 text-st-needs',
    text: 'text-st-needs',
    fill: 'bg-st-needs',
    ring: 'ring-st-needs/40',
  },
  rfp: {
    Icon: FileText,
    tag: 'bg-primary/10 text-brand',
    text: 'text-brand',
    fill: 'bg-primary',
    ring: 'ring-primary/40',
  },
  proposal: {
    Icon: FilePenLine,
    tag: 'bg-st-accepted/12 text-st-accepted',
    text: 'text-st-accepted',
    fill: 'bg-st-accepted',
    ring: 'ring-st-accepted/40',
  },
}

/**
 * 단계 표시(047). 목록에서는 기본인 RFP를 숨기고(always 없이) 사전영업만 드러낸다
 */
export function StageBadge({
  stage,
  always = false,
  className,
}: {
  stage: AdviceStage
  always?: boolean
  className?: string
}) {
  const t = useTranslations('advisor.stage')
  // RFP 권고가 기본이라 표시하지 않는다
  if (stage === 'rfp' && !always) return null
  const { Icon, tag } = STAGE_META[stage]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black whitespace-nowrap',
        tag,
        className,
      )}
    >
      <Icon aria-hidden className="size-3" />
      {t(stage)}
    </span>
  )
}
