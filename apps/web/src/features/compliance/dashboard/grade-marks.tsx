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
  type LucideIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

/** 등급(평가 대상 없음 = none). 현황판·목록·시스템 화면·인쇄가 같은 색을 쓴다 */
export const GRADES = ['compliant', 'partial', 'noncompliant', 'none'] as const
export type Grade = (typeof GRADES)[number]

export const STAGES = [
  'draft',
  'self_submitted',
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
  'discarded',
] as const
export type Stage = (typeof STAGES)[number]

/** 띠·막대 채우기 색 */
export const GRADE_FILL: Record<Grade, string> = {
  compliant: 'bg-st-accepted',
  partial: 'bg-st-needs',
  noncompliant: 'bg-st-rejected',
  none: 'bg-st-superseded/50',
}

/** SVG 선·점 색(currentColor) */
export const GRADE_TEXT: Record<Grade, string> = {
  compliant: 'text-st-accepted',
  partial: 'text-st-needs',
  noncompliant: 'text-st-rejected',
  none: 'text-st-superseded',
}

const GRADE: Record<Grade, { icon: LucideIcon; tone: string }> = {
  compliant: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  partial: { icon: TriangleAlert, tone: 'bg-st-needs/14 text-st-needs' },
  noncompliant: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  none: { icon: CircleMinus, tone: 'bg-surface-2 text-muted' },
}

const STAGE: Record<Stage, { icon: LucideIcon; tone: string }> = {
  draft: { icon: CircleDashed, tone: 'bg-surface-2 text-muted' },
  self_submitted: { icon: Clock, tone: 'bg-st-needs/14 text-st-needs' },
  in_review: { icon: Stamp, tone: 'bg-st-review/12 text-st-review' },
  approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  waived: { icon: ShieldCheck, tone: 'bg-st-waiver/12 text-st-waiver' },
  rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  superseded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
  discarded: { icon: MinusCircle, tone: 'bg-surface-2 text-muted' },
}

const badge = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap'

/** 준수율(천분율 875 → "87.5%") */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? '—' : `${(rate / 10).toFixed(1)}%`
}

export function GradeBadge({ grade, className }: { grade: Grade | null; className?: string }) {
  const t = useTranslations('compliance.views.grade')
  const key: Grade = grade ?? 'none'
  const { icon: Icon, tone } = GRADE[key]
  return (
    <span className={cn(badge, tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {t(key)}
    </span>
  )
}

export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  const t = useTranslations('compliance.views.stage')
  const { icon: Icon, tone } = STAGE[stage]
  return (
    <span className={cn(badge, tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {t(stage)}
    </span>
  )
}

/** 준수율 숫자와 가는 막대(표 칸용). 숫자가 글로 읽히므로 막대는 장식 */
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

const DOT: Record<Schemas['CmpStageProgressDto']['decision'], string> = {
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  pending: 'bg-st-review',
  waiting: 'bg-surface-2 ring-1 ring-inset ring-muted/40',
}

/** 결재 단계 점(승인·반려·차례·대기)과 "n/전체 단계". 점은 장식, 글이 읽힌다 */
export function StageDots({ stages }: { stages: Schemas['CmpStageProgressDto'][] }) {
  const t = useTranslations('compliance.views')
  if (stages.length === 0) return null
  const current = stages.find((s) => s.decision === 'pending')
  const done = stages.filter((s) => s.decision === 'approved').length
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="inline-flex items-center gap-1">
        {stages.map((s) => (
          <span key={s.order} className={cn('size-2 rounded-full', DOT[s.decision])} />
        ))}
      </span>
      <span className="text-xs text-muted tabular-nums">
        {t('approvalOf', { n: current?.order ?? done, total: stages.length })}
      </span>
    </span>
  )
}
