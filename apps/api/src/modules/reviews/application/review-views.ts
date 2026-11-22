import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { ArtifactReader, userRef, type UserRefView } from '../../artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import type { ReviewRequestRow } from './review.repository.js'

export interface ReviewerView {
  user: UserRefView
  decision: 'pending' | 'approved' | 'rejected'
  comment: string | null
  decidedAt: string | null
  removed: boolean
  divisionCodes: DivisionCode[]
}

export interface ReviewRequestView {
  id: string
  kind: 'approve' | 'deprecate'
  status: 'open' | 'approved' | 'rejected' | 'withdrawn'
  reason: string | null
  replacementCode: string | null
  requestedBy: UserRefView
  requestedAt: string
  reviewers: ReviewerView[]
}

export function reviewerDivisions(subject: Subject | null, area: ArchitectArea): DivisionCode[] {
  if (!subject?.active) return []
  return subject.assignments.flatMap((a) =>
    a.role === 'architect' && a.architectArea === area && a.divisionCode ? [a.divisionCode] : [],
  )
}

/** 검토 요청 화면 모양(원칙·기준선 공용). */
@Injectable()
export class ReviewViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
  ) {}

  /** 열린 요청이 있으면 그것, 없으면 마지막 요청 */
  current(requests: readonly ReviewRequestRow[]): ReviewRequestRow | null {
    return [...requests].reverse().find((r) => r.status === 'open') ?? requests.at(-1) ?? null
  }

  async requestView(
    request: ReviewRequestRow,
    area: ArchitectArea,
    users: Map<string, UserRefView>,
  ): Promise<ReviewRequestView> {
    const subjects = new Map(
      await Promise.all(
        request.reviewers.map(async (r) => [r.userId, await this.subjects.load(r.userId)] as const),
      ),
    )
    const replacement = request.replacementArtifactId
      ? await this.reader.codeOf(request.replacementArtifactId)
      : null
    return {
      id: request.id,
      kind: request.kind,
      status: request.status,
      reason: request.reason,
      replacementCode: replacement,
      requestedBy: userRef(users, request.requestedBy),
      requestedAt: request.requestedAt.toISOString(),
      reviewers: request.reviewers.map((r) => ({
        user: userRef(users, r.userId),
        decision: r.decision,
        comment: r.comment,
        decidedAt: r.decidedAt?.toISOString() ?? null,
        removed: r.removedAt !== null,
        divisionCodes: reviewerDivisions(subjects.get(r.userId) ?? null, area),
      })),
    }
  }
}
