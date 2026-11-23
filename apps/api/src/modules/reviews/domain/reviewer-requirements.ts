import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'

/**
 * 영역 프로필이 더하는 검토자 요건(ADR-0021). "이 영역·부문 중 하나에 아키텍트 역할을 가진 검토자가 한 명 이상"을 뜻한다.
 * 예: 기준선과 어긋난 ADR은 그 기준선의 영역·적용 범위 아키텍트를 검토자로 둬야 한다.
 */
export interface ReviewerRequirement {
  key: string
  label: string
  area: ArchitectArea
  divisions: readonly DivisionCode[]
}

/** 요건마다 그 요건을 채우는 사용자 id 집합 */
export type RequirementMembers = ReadonlyMap<string, ReadonlySet<string>>

/** 지정(제외되지 않은) 검토자로 채워지지 않는 요건 */
export function unmetRequirements(
  requirements: readonly ReviewerRequirement[],
  reviewerIds: readonly string[],
  members: RequirementMembers,
): ReviewerRequirement[] {
  return requirements.filter((r) => !reviewerIds.some((id) => members.get(r.key)?.has(id)))
}
