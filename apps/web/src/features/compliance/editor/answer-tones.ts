import { AlertTriangle, Check, type LucideIcon, Minus, X } from 'lucide-react'
import type { JudgmentValue, SelfAnswer } from './answer-rules'

export interface AnswerTone {
  icon: LucideIcon
  on: string
  soft: string
}

export const SELF_TONE: Record<SelfAnswer, AnswerTone> = {
  met: {
    icon: Check,
    on: 'border-st-accepted bg-st-accepted text-white',
    soft: 'bg-st-accepted/12 text-st-accepted',
  },
  unmet: {
    icon: X,
    on: 'border-st-rejected bg-st-rejected text-white',
    soft: 'bg-st-rejected/12 text-st-rejected',
  },
  na: { icon: Minus, on: 'border-muted bg-muted text-white', soft: 'bg-surface-2 text-muted' },
}

export const JUDGMENT_TONE: Record<JudgmentValue, AnswerTone> = {
  compliant: {
    icon: Check,
    on: 'border-st-accepted bg-st-accepted text-white',
    soft: 'bg-st-accepted/12 text-st-accepted',
  },
  noncompliant: {
    icon: X,
    on: 'border-st-rejected bg-st-rejected text-white',
    soft: 'bg-st-rejected/12 text-st-rejected',
  },
  exception: {
    icon: AlertTriangle,
    on: 'border-st-needs bg-st-needs text-white',
    soft: 'bg-st-needs/12 text-st-needs',
  },
  na: { icon: Minus, on: 'border-muted bg-muted text-white', soft: 'bg-surface-2 text-muted' },
}
