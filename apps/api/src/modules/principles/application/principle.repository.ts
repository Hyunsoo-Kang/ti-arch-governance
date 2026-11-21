export const PRINCIPLE_REPOSITORY = Symbol('PRINCIPLE_REPOSITORY')

export type RequestKind = 'approve' | 'deprecate'
export type RequestStatus = 'open' | 'approved' | 'rejected' | 'withdrawn'
export type Decision = 'pending' | 'approved' | 'rejected'

export interface ReviewerRow {
  userId: string
  decision: Decision
  comment: string | null
  decidedAt: Date | null
  addedBy: string
  removedAt: Date | null
}

export interface ReviewRequestRow {
  id: string
  versionId: string
  kind: RequestKind
  status: RequestStatus
  reason: string | null
  replacementArtifactId: string | null
  requestedBy: string
  requestedAt: Date
  closedAt: Date | null
  reviewers: ReviewerRow[]
}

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
  ranked(
    area?: 'AA' | 'TA' | 'DA',
  ): Promise<{ artifactId: string; code: string; area: 'AA' | 'TA' | 'DA'; rank: number }[]>
  maxRank(area: 'AA' | 'TA' | 'DA'): Promise<number | null>
  addEditor(versionId: string, userId: string): Promise<boolean>
  editors(versionIds: readonly string[]): Promise<Map<string, string[]>>
  openRequest(versionId: string): Promise<ReviewRequestRow | null>
  requests(versionIds: readonly string[]): Promise<ReviewRequestRow[]>
  createRequest(input: {
    versionId: string
    kind: RequestKind
    requestedBy: string
    reason: string | null
    replacementArtifactId: string | null
    reviewerIds: readonly string[]
  }): Promise<string>
  closeRequest(id: string, status: Exclude<RequestStatus, 'open'>, at: Date): Promise<void>
  addReviewers(requestId: string, userIds: readonly string[], addedBy: string): Promise<void>
  removeReviewer(requestId: string, userId: string, at: Date): Promise<void>
  decide(
    requestId: string,
    userId: string,
    decision: Exclude<Decision, 'pending'>,
    comment: string | null,
    at: Date,
  ): Promise<void>
  openRequestsWithReviewer(userId: string): Promise<ReviewRequestRow[]>
}
