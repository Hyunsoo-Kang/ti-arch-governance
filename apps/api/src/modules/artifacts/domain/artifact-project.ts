import type { ArtifactType } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** 007 FR-031: 프로젝트는 ADR·리뷰에만 붙는다 */
export const projectAllowed = (type: ArtifactType): boolean => type === 'ADR' || type === 'REV'

export interface ProjectRef {
  divisionCode: string
  status: 'active' | 'closed'
}

const invalid = (message: string) =>
  new DomainError('validation', message, { errors: [{ field: 'projectCode', message }] })

/**
 * 산출물에 프로젝트를 붙일 수 있는지(data-model §2). 프로젝트 부문이 산출물 부문 중 하나여야 하고, 종료된 프로젝트는 새로 붙일 수 없다.
 * 이미 붙어 있던 종료 프로젝트를 그대로 두는 것은 호출자가 비교해 건너뛴다.
 */
export function checkArtifactProject(
  type: ArtifactType,
  divisionCodes: readonly string[],
  project: ProjectRef | null,
): void {
  if (!project) return
  if (!projectAllowed(type)) throw invalid('프로젝트는 ADR·리뷰에만 붙일 수 있습니다')
  if (!divisionCodes.includes(project.divisionCode)) throw invalid('프로젝트 부문이 산출물 부문에 없습니다')
  if (project.status === 'closed') throw invalid('종료된 프로젝트는 새로 고를 수 없습니다')
}
