'use client'

import type { Schemas } from '@tig/api-client'
import { CheckCircle2, CircleDashed, Clock, Flag, MinusCircle, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, type BadgeTone } from '@/shared/ui/badge'

type ReviewStatus = Schemas['ReviewDetailDto']['status']
type Result = NonNullable<Schemas['ReviewDetailDto']['result']>
export type Severity = Schemas['FindingDto']['severity']

const MUTED = 'bg-surface-2 text-muted'

const STATUS: Record<ReviewStatus, BadgeTone> = {
  draft: { icon: CircleDashed, tone: MUTED },
  in_review: { icon: Clock, tone: 'bg-st-review/12 text-st-review' },
  approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  superseded: { icon: MinusCircle, tone: MUTED },
  deprecated: { icon: MinusCircle, tone: MUTED },
  waived: { icon: CheckCircle2, tone: 'bg-st-waiver/12 text-st-waiver' },
  discarded: { icon: MinusCircle, tone: MUTED },
}

const RESULT_TONE: Record<Result, string> = {
  pass: 'bg-st-accepted/12 text-st-accepted',
  conditional: 'bg-st-needs/14 text-st-needs',
}

export const SEVERITY_TONE: Record<Severity, string> = {
  high: 'bg-st-rejected/12 text-st-rejected',
  medium: 'bg-st-needs/14 text-st-needs',
  low: MUTED,
}

export function ReviewStatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  const t = useTranslations('reviews.status')
  return (
    <Badge variant="soft" {...STATUS[status]} className={className}>
      {t(status)}
    </Badge>
  )
}

export function ResultBadge({ result, className }: { result: Result; className?: string }) {
  const t = useTranslations('reviews.result')
  return (
    <Badge variant="soft" icon={Flag} tone={RESULT_TONE[result]} className={className}>
      {t(result)}
    </Badge>
  )
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const t = useTranslations('reviews.severity')
  return (
    <Badge variant="soft" tone={SEVERITY_TONE[severity]}>
      {t(severity)}
    </Badge>
  )
}
