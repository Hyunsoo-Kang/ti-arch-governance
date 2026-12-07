import type { Schemas } from '@tig/api-client'
import {
  CheckCircle2,
  CircleDashed,
  CircleMinus,
  Clock,
  MinusCircle,
  ShieldCheck,
  Stamp,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatRate } from '@/shared/lib/format-rate'
import { StageDots as Dots } from '@/shared/review/approval-rail'
import { Badge, type BadgeTone } from '@/shared/ui/badge'
import type { AssessmentStage } from '../stages'

/** 등급 칸(none = 승인된 결과 없음). 서버 등급 집계(GradeCountsDto)와 같은 칸 */
export const GRADES = [
  'compliant',
  'partial',
  'noncompliant',
  'none',
] as const satisfies readonly (keyof Schemas['GradeCountsDto'])[]
export type Grade = (typeof GRADES)[number]

export const GRADE_FILL: Record<Grade, string> = {
  compliant: 'bg-st-accepted',
  partial: 'bg-st-needs',
  noncompliant: 'bg-st-rejected',
  none: 'bg-st-superseded/50',
}

export const GRADE_TEXT: Record<Grade, string> = {
  compliant: 'text-st-accepted',
  partial: 'text-st-needs',
  noncompliant: 'text-st-rejected',
  none: 'text-st-superseded',
}

const GRADE: Record<Grade, BadgeTone> = {
  compliant: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  partial: { icon: TriangleAlert, tone: 'bg-st-needs/14 text-st-needs' },
  noncompliant: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  none: { icon: CircleMinus, tone: 'bg-surface-2 text-muted' },
}

const STAGE: Record<AssessmentStage, BadgeTone> = {
  draft: { icon: CircleDashed, tone: 'bg-surface-2 text-muted' },
  self_submitted: { icon: Clock, tone: 'bg-st-needs/14 text-st-needs' },
  in_review: { icon: Stamp, tone: 'bg-st-review/12 text-st-review' },
  approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  waived: { icon: ShieldCheck, tone: 'bg-st-waiver/12 text-st-waiver' },
  rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  superseded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
  discarded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
}

export function GradeBadge({ grade, className }: { grade: Grade | null; className?: string }) {
  const t = useTranslations('compliance.views.grade')
  const key: Grade = grade ?? 'none'
  return (
    <Badge {...GRADE[key]} variant="soft" className={className}>
      {t(key)}
    </Badge>
  )
}

export function StageBadge({ stage, className }: { stage: AssessmentStage; className?: string }) {
  const t = useTranslations('compliance.views.stage')
  return (
    <Badge {...STAGE[stage]} variant="soft" className={className}>
      {t(stage)}
    </Badge>
  )
}

/** 숫자가 글로 읽히므로 막대는 장식 */
export function RateMeter({ rate, grade }: { rate: number | null; grade: Grade | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="w-12 text-right font-bold tabular-nums">{formatRate(rate)}</span>
      {rate === null ? null : (
        <span aria-hidden className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
          <span
            className={cn('m-wipe-right block h-full rounded-full', GRADE_FILL[grade ?? 'none'])}
            style={{ width: `${Math.min(100, rate / 10)}%` }}
          />
        </span>
      )}
    </span>
  )
}

export function StageDots({ stages }: { stages: Schemas['CmpStageProgressDto'][] }) {
  const t = useTranslations('compliance.views')
  return <Dots stages={stages} summary={(n, total) => t('approvalOf', { n, total })} />
}
