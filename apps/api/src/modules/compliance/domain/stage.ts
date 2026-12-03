/** 평가 진행 단계(contracts AssessmentStage). 최신 버전 상태 + 자가 점검 제출 + 폐기 */
export const ASSESSMENT_STAGES = [
  'draft',
  'self_submitted',
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
  'discarded',
] as const
export type AssessmentStage = (typeof ASSESSMENT_STAGES)[number]

/** 영업에게 보이는 단계: 결재 요청 이후(C15) */
export const REQUESTED_STAGES: readonly AssessmentStage[] = [
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
]

/** 마감 판정에서 끝난 것으로 보는 단계 */
export const COMPLETED_STAGES: readonly AssessmentStage[] = ['approved', 'waived', 'superseded']

const STAGE_BY_STATUS: ReadonlyMap<string, AssessmentStage> = new Map([
  ['in_review', 'in_review'],
  ['approved', 'approved'],
  ['waived', 'waived'],
  ['rejected', 'rejected'],
  ['superseded', 'superseded'],
  ['deprecated', 'discarded'],
])
const REQUESTED: ReadonlySet<string> = new Set(REQUESTED_STAGES)
const COMPLETED: ReadonlySet<string> = new Set(COMPLETED_STAGES)

export interface StageInput {
  discardedAt: Date | null
  artifact: {
    latestVersionNo: number
    versions: {
      versionNo: number
      status: string
      complianceVersion?: { selfSubmittedAt: Date | null } | null
    }[]
  }
}

export function stageOf(input: StageInput): AssessmentStage {
  if (input.discardedAt) return 'discarded'
  const latest = input.artifact.versions.find((v) => v.versionNo === input.artifact.latestVersionNo)
  if (!latest) return 'draft'
  if (latest.status === 'draft') return latest.complianceVersion?.selfSubmittedAt ? 'self_submitted' : 'draft'
  return STAGE_BY_STATUS.get(latest.status) ?? 'draft'
}

export function isRequestedStage(stage: string): boolean {
  return REQUESTED.has(stage)
}

export function isCompletedStage(stage: string): boolean {
  return COMPLETED.has(stage)
}
