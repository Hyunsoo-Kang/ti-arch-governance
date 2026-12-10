import type { ArtifactType } from '../../../shared/authz/index.js'
import { invalidField } from '../../../shared/errors/domain-error.js'

/** 007 FR-031: 프로젝트는 ADR·리뷰에 붙는다. 067: 고객사 범위 원칙도 그 고객사 프로젝트에 붙는다 */
export const projectAllowed = (type: ArtifactType): boolean =>
  type === 'ADR' || type === 'REV' || type === 'PRN'

export interface ProjectRef {
  divisionCode: string
  status: 'active' | 'closed'
  /** 053 프로젝트 고객사. 사내 프로젝트는 null */
  clientId?: string | null | undefined
}

const invalid = (message: string) => invalidField('projectCode', message)

/**
 * 산출물에 프로젝트를 붙일 수 있는지(data-model §2). 프로젝트 부문이 산출물 부문 중 하나여야 하고, 종료된 프로젝트는 새로 붙일 수 없다.
 * 원칙(067)은 고객사 범위여야 하고, 프로젝트 고객사가 그 범위에 있어야 한다.
 * 이미 붙어 있던 종료 프로젝트를 그대로 두는 것은 호출자가 비교해 건너뛴다.
 */
export function checkArtifactProject(
  type: ArtifactType,
  divisionCodes: readonly string[],
  project: ProjectRef | null,
  clientIds: readonly string[] = [],
): void {
  if (!project) return
  if (!projectAllowed(type)) throw invalid('프로젝트는 ADR·리뷰·원칙에만 붙일 수 있습니다')
  if (!divisionCodes.includes(project.divisionCode)) throw invalid('프로젝트 부문이 산출물 부문에 없습니다')
  if (type === 'PRN' && (!project.clientId || !clientIds.includes(project.clientId)))
    throw invalid('원칙 적용 범위의 고객사 프로젝트만 고를 수 있습니다')
  if (project.status === 'closed') throw invalid('종료된 프로젝트는 새로 고를 수 없습니다')
}

/** 원칙 범위에서 프로젝트 고객사가 빠지면 연결을 풀어야 한다(067) */
export const projectOutOfScope = (projectClientId: string | null, clientIds: readonly string[]): boolean =>
  projectClientId === null || !clientIds.includes(projectClientId)
