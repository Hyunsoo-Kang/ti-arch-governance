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
  if (latest.status === 'deprecated') return 'discarded'
  return latest.status as AssessmentStage
}

/** 영업에게 보이는 단계: 결재 요청 이후(C15) */
export const REQUESTED_STAGES: readonly AssessmentStage[] = [
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
]
