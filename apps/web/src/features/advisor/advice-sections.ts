import type { Schemas } from '@tig/api-client'

export type AdviceSection = keyof Schemas['AdviceSectionsDto']
export type AdviceStage = Schemas['AdviceStage']
export type GroundTier = Schemas['GroundTier']
type TierCounts = Schemas['TierCountsDto']

/** 단계별 구역 순서(047). API 기본 배치(STAGE_SECTIONS)와 같은 순서여야 두 보기가 어긋나지 않는다 */
export const STAGE_SECTIONS: Record<AdviceStage, readonly AdviceSection[]> = {
  rfp: ['technologies', 'principles', 'decisions', 'similar', 'current', 'risks', 'gaps', 'questions'],
  presales: ['questions', 'directions', 'current', 'risks', 'assumptions', 'technologies', 'gaps'],
  // 054 제안 초안은 권고 구역이 없다(장·추적표로 보인다)
  proposal: [],
}

/** 단계와 무관하게 모든 구역(AI 배치의 나머지 묶음·ADR 초안 고르기용) */
export const ALL_SECTIONS: readonly AdviceSection[] = [
  'current',
  'principles',
  'technologies',
  'decisions',
  'similar',
  'directions',
  'risks',
  'gaps',
  'questions',
  'assumptions',
]

export function visibleSections(
  sections: Record<AdviceSection, readonly unknown[]>,
  stage: AdviceStage,
): AdviceSection[] {
  return STAGE_SECTIONS[stage].filter((s) => sections[s].length > 0)
}

/** 높은 근거부터 */
export const TIERS = [
  'internal',
  'standard',
  'reference',
  'material',
  'general',
] as const satisfies readonly GroundTier[]

export interface CoverageSegment {
  tier: GroundTier
  count: number
  /** 전체에서 차지하는 비율(%). 합은 100 */
  share: number
  /** 막대에서 시작하는 위치(%) */
  offset: number
}

/** 충족도 막대 조각. 0개 등급은 빼고, 전체가 0이면 빈 배열 */
export function coverageSegments(counts: TierCounts): CoverageSegment[] {
  const total = TIERS.reduce((sum, t) => sum + counts[t], 0)
  if (total === 0) return []
  let offset = 0
  return TIERS.filter((t) => counts[t] > 0).map((tier) => {
    const share = (counts[tier] / total) * 100
    const segment = { tier, count: counts[tier], share, offset }
    offset += share
    return segment
  })
}
