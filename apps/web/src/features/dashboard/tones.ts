import type { Domain } from './work-buckets'

export const DOMAIN_FILL: Record<Domain, string> = {
  PRN: 'bg-primary',
  BSL: 'bg-st-waiver',
  ADR: 'bg-st-superseded',
  REV: 'bg-st-review',
  CMP: 'bg-st-accepted',
  SYS: 'bg-st-draft',
}

export const STATUS_FILL: Record<string, string> = {
  proposal: 'bg-st-waiver',
  draft: 'bg-st-draft',
  self_submitted: 'bg-st-needs',
  in_review: 'bg-st-review',
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  superseded: 'bg-st-superseded',
}

export const GRADES = ['compliant', 'partial', 'noncompliant', 'none'] as const
export const GRADE_FILL: Record<(typeof GRADES)[number], string> = {
  compliant: 'bg-st-accepted',
  partial: 'bg-st-needs',
  noncompliant: 'bg-st-rejected',
  none: 'bg-st-superseded/50',
}
