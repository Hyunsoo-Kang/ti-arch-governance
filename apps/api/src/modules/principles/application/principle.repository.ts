import type { ProjectRefView } from '../../taxonomy/index.js'
export const PRINCIPLE_REPOSITORY = Symbol('PRINCIPLE_REPOSITORY')

export interface PrincipleRow {
  artifactId: string
  catalogRank: number | null
  replacedByArtifactId: string | null
}

export interface PrincipleRepository {
  createPrinciple(artifactId: string): Promise<void>
  principle(artifactId: string): Promise<PrincipleRow | null>
  setReplacement(artifactId: string, replacedByArtifactId: string | null): Promise<void>
  setCatalogRank(artifactId: string, rank: number | null): Promise<void>
  ranked(area?: 'AA' | 'TA' | 'DA'): Promise<
    {
      artifactId: string
      code: string
      area: 'AA' | 'TA' | 'DA'
      rank: number
      /** 067 원칙이 붙은 프로젝트 */
      project: ProjectRefView | null
    }[]
  >
  maxRank(area: 'AA' | 'TA' | 'DA'): Promise<number | null>
}
