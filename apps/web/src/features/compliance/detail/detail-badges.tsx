import type { Schemas } from '@tig/api-client'
import {
  Archive,
  CheckCircle2,
  CircleSlash,
  ClipboardCheck,
  Clock,
  GitBranch,
  Pencil,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Badge, type BadgeTone } from '@/shared/ui/badge'
import type { AssessmentStage } from '../stages'

export type Grade = NonNullable<Schemas['ScoreDto']['grade']>
export type JudgmentValue = NonNullable<Schemas['JudgmentViewDto']['value']>

const STAGE: Record<AssessmentStage, BadgeTone> = {
  draft: { icon: Pencil, tone: 'text-st-draft' },
  self_submitted: { icon: ClipboardCheck, tone: 'text-st-review' },
  in_review: { icon: Clock, tone: 'text-st-review' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  waived: { icon: ShieldCheck, tone: 'text-st-waiver' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded' },
  discarded: { icon: Archive, tone: 'text-st-deprecated' },
}

export const GRADE_TONE: Record<Grade, string> = {
  compliant: 'text-st-accepted',
  partial: 'text-st-needs',
  noncompliant: 'text-st-rejected',
}

export const JUDGMENT_TONE: Record<JudgmentValue, string> = {
  compliant: 'bg-st-accepted text-white',
  noncompliant: 'bg-st-rejected text-white',
  exception: 'bg-st-waiver text-white',
  na: 'bg-muted/70 text-white',
}

const isStage = (value: string): value is AssessmentStage => value in STAGE

export function StageBadge({ stage, className }: { stage: string; className?: string }) {
  const t = useTranslations('compliance.detail.stage')
  if (!isStage(stage))
    return (
      <Badge tone="text-muted" className={className}>
        {stage}
      </Badge>
    )
  return (
    <Badge {...STAGE[stage]} className={className}>
      {t(stage)}
    </Badge>
  )
}

export function GradeBadge({ grade, className }: { grade: Grade | null; className?: string }) {
  const t = useTranslations('compliance.detail.grade')
  if (!grade)
    return (
      <Badge icon={CircleSlash} tone="text-muted" className={className}>
        {t('none')}
      </Badge>
    )
  return (
    <Badge tone={cn('font-bold', GRADE_TONE[grade])} className={className}>
      {t(grade)}
    </Badge>
  )
}
