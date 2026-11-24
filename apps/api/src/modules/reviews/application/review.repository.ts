export const REVIEW_REPOSITORY = Symbol('REVIEW_REPOSITORY')

export type RequestKind = 'approve' | 'deprecate'
export type RequestStatus = 'open' | 'approved' | 'rejected' | 'withdrawn'
export type Decision = 'pending' | 'approved' | 'rejected'

export interface ReviewerRow {
  userId: string
  /** 단계(순차) 결재 순서(ADR-0022). null이면 전원 승인 방식 */
  stage: number | null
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

export interface ReviewRepository {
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
    /** 단계 방식이면 단계별 결재자(reviewerIds 대신) */
    stages?: readonly { userId: string; stage: number }[]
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
  /** 단계 결재자 교체: 기존 결재자를 빼고 같은 단계에 새 결재자를 둔다 */
  replaceStageReviewer(
    requestId: string,
    fromUserId: string,
    toUserId: string,
    stage: number,
    addedBy: string,
    at: Date,
  ): Promise<void>
  openRequestsWithReviewer(userId: string): Promise<ReviewRequestRow[]>
}
