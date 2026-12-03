import type { Schemas } from '@tig/api-client'
import {
  Ban,
  CheckCircle2,
  CircleCheck,
  CircleDashed,
  Clock,
  FlaskConical,
  Hourglass,
  type LucideIcon,
  OctagonAlert,
  Pencil,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import type { HealthLevel } from './project-filters'

type Overview = Schemas['ProjectOverviewDto']
export type TechLevel = NonNullable<Schemas['TechConformanceDto']['level']>
export type Grade = keyof Schemas['GradeMixDto']

// 색만으로 구분하지 않는다: 건강은 아이콘·글자, 단계는 칸 수·글자를 함께 쓴다.
export const HEALTH_META: Record<HealthLevel, { icon: LucideIcon; text: string; dot: string; tint: string }> =
  {
    risk: { icon: OctagonAlert, text: 'text-st-rejected', dot: 'bg-st-rejected', tint: 'bg-st-rejected/10' },
    watch: { icon: TriangleAlert, text: 'text-st-needs', dot: 'bg-st-needs', tint: 'bg-st-needs/12' },
    ok: { icon: CircleCheck, text: 'text-st-accepted', dot: 'bg-st-accepted', tint: 'bg-st-accepted/10' },
  }

export const GATE_META: Record<
  Schemas['ProjectGateState'],
  { icon: LucideIcon; tone: string; node: string }
> = {
  passed: { icon: CheckCircle2, tone: 'text-st-accepted', node: 'bg-st-accepted text-white' },
  in_review: { icon: Clock, tone: 'text-st-review', node: 'bg-st-review text-white' },
  draft: { icon: Pencil, tone: 'text-st-draft', node: 'bg-st-draft text-white' },
  rejected: { icon: XCircle, tone: 'text-st-rejected', node: 'bg-st-rejected text-white' },
  upcoming: { icon: CircleDashed, tone: 'text-muted', node: 'bg-surface-2 text-muted' },
}

export const TECH_LEVEL_META: Record<TechLevel, { icon: LucideIcon; tone: string; tint: string }> = {
  standard: { icon: CheckCircle2, tone: 'text-st-accepted', tint: '' },
  allowed: { icon: CircleCheck, tone: 'text-st-review', tint: '' },
  assess: { icon: FlaskConical, tone: 'text-st-waiver', tint: '' },
  sunset: { icon: Hourglass, tone: 'text-st-needs', tint: 'bg-st-needs/8' },
  prohibited: { icon: Ban, tone: 'text-st-rejected', tint: 'bg-st-rejected/8' },
}

export const DECISION_BAR: { key: keyof Overview['decisions']['counts']; tone: string }[] = [
  { key: 'approved', tone: 'bg-st-accepted' },
  { key: 'in_review', tone: 'bg-st-review' },
  { key: 'draft', tone: 'bg-st-draft' },
  { key: 'rejected', tone: 'bg-st-rejected' },
  { key: 'superseded', tone: 'bg-st-superseded' },
  { key: 'deprecated', tone: 'bg-st-deprecated' },
]

export const GRADE_BAR: { key: Grade; tone: string }[] = [
  { key: 'compliant', tone: 'bg-st-accepted' },
  { key: 'partial', tone: 'bg-st-needs' },
  { key: 'noncompliant', tone: 'bg-st-rejected' },
  { key: 'pending', tone: 'bg-st-draft' },
]

export const GRADE_TEXT: Record<Exclude<Grade, 'pending'>, string> = {
  compliant: 'text-st-accepted',
  partial: 'text-st-needs',
  noncompliant: 'text-st-rejected',
}

export const ACTIVITY_DOT: Record<Schemas['ProjectActivityKind'], string> = {
  adr_created: 'bg-st-draft',
  adr_approved: 'bg-st-accepted',
  review_created: 'bg-st-draft',
  review_result: 'bg-st-accepted',
  assessment_approved: 'bg-st-accepted',
  action_created: 'bg-st-needs',
  ai_request: 'bg-primary',
}

export const SIGNAL_TEXT: Record<Schemas['ProjectSignalLevel'], string> = {
  risk: 'text-st-rejected',
  watch: 'text-st-needs',
}
