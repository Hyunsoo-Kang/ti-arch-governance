import type { Schemas } from '@tig/api-client'
import {
  Archive,
  CheckCircle2,
  CircleSlash,
  ClipboardCheck,
  Clock,
  GitBranch,
  type LucideIcon,
  Pencil,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export type AssessmentStage = Schemas['AssessmentDetailDto']['stage']
export type Grade = NonNullable<Schemas['ScoreDto']['grade']>
export type JudgmentValue = NonNullable<Schemas['JudgmentViewDto']['value']>
export type SelfAnswer = NonNullable<Schemas['SelfCheckViewDto']['answer']>

const STAGE: Record<AssessmentStage, { icon: LucideIcon; tone: string }> = {
  draft: { icon: Pencil, tone: 'text-st-draft' },
  self_submitted: { icon: ClipboardCheck, tone: 'text-st-review' },
  in_review: { icon: Clock, tone: 'text-st-review' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  waived: { icon: ShieldCheck, tone: 'text-st-waiver' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded' },
  discarded: { icon: Archive, tone: 'text-st-deprecated' },
}

/** 등급 색(다이얼·배지 공용) */
export const GRADE_TONE: Record<Grade, string> = {
  compliant: 'text-st-accepted',
  partial: 'text-st-needs',
  noncompliant: 'text-st-rejected',
}

/** 판정 색: 채움 배경 */
export const JUDGMENT_TONE: Record<JudgmentValue, string> = {
  compliant: 'bg-st-accepted text-white',
  noncompliant: 'bg-st-rejected text-white',
  exception: 'bg-st-waiver text-white',
  na: 'bg-muted/70 text-white',
}

const badge =
  'inline-flex items-center gap-1 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium whitespace-nowrap'

const isStage = (value: string): value is AssessmentStage => value in STAGE

/** 평가 버전 상태(작성 중·판정 중·결재 중·승인·예외 승인·반려·대체됨·폐기) */
export function StageBadge({ stage, className }: { stage: string; className?: string }) {
  const t = useTranslations('compliance.detail.stage')
  if (!isStage(stage)) return <span className={cn(badge, 'text-muted', className)}>{stage}</span>
  const { icon: Icon, tone } = STAGE[stage]
  return (
    <span className={cn(badge, tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {t(stage)}
    </span>
  )
}

/** 등급(준수·부분 준수·미준수). 없으면 "등급 없음" */
export function GradeBadge({ grade, className }: { grade: Grade | null; className?: string }) {
  const t = useTranslations('compliance.detail.grade')
  if (!grade)
    return (
      <span className={cn(badge, 'text-muted', className)}>
        <CircleSlash aria-hidden className="size-3.5" />
        {t('none')}
      </span>
    )
  return <span className={cn(badge, 'font-bold', GRADE_TONE[grade], className)}>{t(grade)}</span>
}

/** 천분율 → "87.5%" */
export const rateText = (rate: number | null | undefined): string =>
  rate === null || rate === undefined ? '—' : `${(rate / 10).toFixed(1)}%`
