import type { BaselineItem, Level } from '../domain/baseline-body.js'

export const BASELINE_REPOSITORY = Symbol('BASELINE_REPOSITORY')

export interface BaselineRow {
  artifactId: string
  nextItemNo: number
  replacedByArtifactId: string | null
}

export interface ItemRow {
  versionId: string
  itemNo: number
  technologyId: string
  categoryId: string
  level: Level
  sunsetOn: string | null
}

export interface BaselineRepository {
  create(artifactId: string): Promise<void>
  baseline(artifactId: string): Promise<BaselineRow | null>
  setNextItemNo(artifactId: string, nextItemNo: number): Promise<void>
  setReplacement(artifactId: string, replacedByArtifactId: string | null): Promise<void>
  /** 버전의 항목 행을 본문과 같게 다시 쓴다(B3). */
  replaceItems(versionId: string, items: readonly BaselineItem[]): Promise<void>
}
