import type { Schemas } from '@tig/api-client'

export type AssessmentStage = Schemas['AssessmentDetailDto']['stage']

export const ASSESSMENT_STAGES = [
  'draft',
  'self_submitted',
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
  'discarded',
] as const satisfies readonly AssessmentStage[]
