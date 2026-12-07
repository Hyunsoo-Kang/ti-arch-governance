'use client'

import { Building2, FileText, Globe, type LucideIcon, ShieldCheck, Sparkle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import type { GroundTier } from './advice-sections'

/** 근거 등급은 색만으로 구분하지 않는다: 아이콘 + 글자 + 색. 일반 지식은 빗금으로 "비어 있음"을 보인다 */
export const TIER_META: Record<GroundTier, { icon: LucideIcon; tag: string; text: string; fill: string }> = {
  internal: {
    icon: Building2,
    tag: 'bg-st-accepted/12 text-st-accepted',
    text: 'text-st-accepted',
    fill: 'bg-st-accepted',
  },
  standard: {
    icon: ShieldCheck,
    tag: 'bg-primary/10 text-primary',
    text: 'text-primary',
    fill: 'bg-primary',
  },
  reference: {
    icon: Globe,
    tag: 'bg-st-superseded/10 text-st-superseded',
    text: 'text-st-superseded',
    fill: 'bg-st-superseded',
  },
  material: {
    icon: FileText,
    tag: 'bg-st-waiver/12 text-st-waiver',
    text: 'text-st-waiver',
    fill: 'bg-st-waiver',
  },
  general: {
    icon: Sparkle,
    tag: 'bg-surface-2 text-st-draft',
    text: 'text-st-draft',
    fill: 'bg-st-draft/70',
  },
}

/** 일반 지식 막대·점의 빗금 */
export const GENERAL_HATCH: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, transparent 0 3px, color-mix(in oklab, var(--background) 55%, transparent) 3px 5px)',
}

export function TierTag({ tier, className }: { tier: GroundTier; className?: string }) {
  const t = useTranslations('advisor.tier')
  const { icon: Icon, tag } = TIER_META[tier]
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5', tag, className)}>
      <Icon aria-hidden className="size-3" />
      {t(`tag.${tier}`)}
    </span>
  )
}

/** 등급 점(범례·관심사 지도) */
export function TierDot({
  tier,
  className,
  style,
}: {
  tier: GroundTier
  className?: string
  style?: CSSProperties
}) {
  return (
    <span
      aria-hidden
      style={{ ...(tier === 'general' ? GENERAL_HATCH : {}), ...style }}
      className={cn('inline-block size-2.5 shrink-0 rounded-full', TIER_META[tier].fill, className)}
    />
  )
}
