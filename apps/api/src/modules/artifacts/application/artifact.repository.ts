import type { ArchitectArea, ArtifactType, DivisionCode } from '../../../shared/authz/index.js'
import type { Artifact } from '../domain/artifact.js'
import type { ReferenceRelation, ReferenceTarget } from '../domain/reference.js'

export const ARTIFACT_REPOSITORY = Symbol('ARTIFACT_REPOSITORY')
export const ID_COUNTER = Symbol('ID_COUNTER')

export interface IdCounter {
  next(type: ArtifactType, area: ArchitectArea | null): Promise<number>
}

export interface NewReference {
  fromVersionId: string
  toArtifactId: string
  toVersionNo: number
  relation: ReferenceRelation
  createdBy: string
}

export interface StoredReference extends NewReference {
  id: string
}

export interface Downstream {
  referenceId: string
  artifactId: string
  code: string
  type: ArtifactType
  ownerId: string
  versionId: string
  versionNo: number
  approved: boolean
}

export interface ArtifactRepository {
  load(code: string): Promise<Artifact | null>
  loadMany(codes: readonly string[]): Promise<Artifact[]>
  save(artifact: Artifact): Promise<void>
  ensureDivisions(codes: readonly DivisionCode[]): Promise<void>
  referenceTargets(fromVersionId: string): Promise<ReferenceTarget[]>
  addReference(reference: NewReference): Promise<string>
  findReference(id: string): Promise<StoredReference | null>
  removeReference(id: string): Promise<void>
  clearReferenceFlags(fromVersionId: string): Promise<void>
  downstream(artifactId: string): Promise<Downstream[]>
  flagReferences(artifactId: string, belowVersionNo: number, at: Date): Promise<Downstream[]>
  flagVersionsNeedingReview(versionIds: readonly string[], at: Date): Promise<string[]>
}
