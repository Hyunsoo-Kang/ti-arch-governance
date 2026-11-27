'use client'

import { CheckCircle2, CircleDashed, Clock, Flag, MinusCircle, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

const badge = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap'

const STATUS: Record<string, { icon: typeof Clock; tone: string }> = {
  draft: { icon: CircleDashed, tone: 'bg-surface-2 text-muted' },
  in_review: { icon: Clock, tone: 'bg-st-review/12 text-st-review' },
  approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  superseded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
  deprecated: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
  waived: { icon: CheckCircle2, tone: 'bg-st-waiver/12 text-st-waiver' },
  discarded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
}

export type ReviewStatus = keyof typeof STATUS

/** 리뷰 버전 상태(작성 중·결재 중·승인·반려·폐기) */
export function ReviewStatusBadge({ status, className }: { status: string; className?: string }) {
  const t = useTranslations('reviews.status')
  const { icon: Icon, tone } = STATUS[status] ?? { icon: CircleDashed, tone: 'bg-surface-2 text-muted' }
  return (
    <span className={cn(badge, tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {t.has(status) ? t(status as 'draft') : status}
    </span>
  )
}

/** 리뷰 결과(통과·조건부 통과) */
export function ResultBadge({ result, className }: { result: 'pass' | 'conditional'; className?: string }) {
  const t = useTranslations('reviews.result')
  return (
    <span
      className={cn(
        badge,
        result === 'pass' ? 'bg-st-accepted/12 text-st-accepted' : 'bg-st-needs/14 text-st-needs',
        className,
      )}
    >
      <Flag aria-hidden className="size-3.5" />
      {t(result)}
    </span>
  )
}

export const SEVERITY_TONE: Record<'high' | 'medium' | 'low', string> = {
  high: 'bg-st-rejected/12 text-st-rejected',
  medium: 'bg-st-needs/14 text-st-needs',
  low: 'bg-surface-2 text-muted',
}

export function SeverityBadge({ severity }: { severity: 'high' | 'medium' | 'low' }) {
  const t = useTranslations('reviews.severity')
  return <span className={cn(badge, SEVERITY_TONE[severity])}>{t(severity)}</span>
}
