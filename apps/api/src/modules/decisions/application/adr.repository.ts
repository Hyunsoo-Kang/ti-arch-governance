import type { ArchitectArea } from '../../../shared/authz/index.js'

export const ADR_REPOSITORY = Symbol('ADR_REPOSITORY')

/** data-model Adr */
export interface AdrRow {
  artifactId: string
  architectArea: ArchitectArea
  nextOptionNo: number
  supersededByArtifactId: string | null
}

export interface GroundItemRow {
  versionId: string
  referenceId: string
  itemNo: number
}

export interface AdrRepository {
  create(artifactId: string, area: ArchitectArea): Promise<void>
  adr(artifactId: string): Promise<AdrRow | null>
  adrs(artifactIds: readonly string[]): Promise<Map<string, AdrRow>>
  setNextOptionNo(artifactId: string, nextOptionNo: number): Promise<void>
  setSupersededBy(artifactId: string, supersededByArtifactId: string | null): Promise<void>
  /** 버전의 관련 기술·대상 시스템 행을 본문과 같게 다시 쓴다(research D11). */
  replaceRows(
    versionId: string,
    technologyIds: readonly string[],
    systemIds: readonly string[],
  ): Promise<void>
  /** 버전의 근거 기준선 항목 행을 다시 쓴다(research D6). */
  replaceGroundItems(versionId: string, items: readonly Omit<GroundItemRow, 'versionId'>[]): Promise<void>
  groundItems(versionIds: readonly string[]): Promise<GroundItemRow[]>
  /** 버전들의 관련 기술 행 */
  technologies(versionIds: readonly string[]): Promise<{ versionId: string; technologyId: string }[]>
}
