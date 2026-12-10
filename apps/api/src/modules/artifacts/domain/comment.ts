import { COMMENT_BODY_MAX as BODY_MAX } from '@tig/rules'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { VersionStatus } from './version-status.js'

const ANCHOR_MAX = 40
const CLOSED: readonly VersionStatus[] = ['superseded', 'deprecated']

export function checkCommentBody(body: string): string {
  const trimmed = body.trim()
  if (trimmed.length < 1 || trimmed.length > BODY_MAX)
    throw new DomainError('validation', '댓글 길이 오류', {
      errors: [{ field: 'body', message: `댓글은 1~${BODY_MAX}자` }],
    })
  return trimmed
}

/** 댓글 대상 위치(예: 기준선 항목 `item:7`). 커널은 형식을 해석하지 않고 길이만 확인한다. */
export function checkAnchor(anchor: string | undefined): string | null {
  const trimmed = anchor?.trim() ?? ''
  if (trimmed.length === 0) return null
  if (trimmed.length > ANCHOR_MAX)
    throw new DomainError('validation', '댓글 위치 오류', {
      errors: [{ field: 'anchor', message: `위치는 ${ANCHOR_MAX}자 이하` }],
    })
  return trimmed
}

export function checkReplyTarget(
  parent: { versionId: string; parentId: string | null },
  versionId: string,
): void {
  if (parent.versionId !== versionId || parent.parentId !== null)
    throw new DomainError('validation', '답글 대상 오류', {
      errors: [{ field: 'parentId', message: '같은 버전의 최상위 댓글에만 답글을 달 수 있습니다' }],
    })
}

export function checkResolvable(comment: { parentId: string | null }): void {
  if (comment.parentId !== null)
    throw new DomainError('validation', '답글은 해결 표시를 할 수 없음', {
      errors: [{ field: 'commentId', message: '최상위 댓글만 해결할 수 있습니다' }],
    })
}

/** 댓글을 달고 고칠 수 있는 버전: 확정(승인·대체·폐기)되지 않은 것 */
export function isCommentable(version: { status: VersionStatus; approvedAt: Date | null }): boolean {
  return version.approvedAt === null && !CLOSED.includes(version.status)
}

export function checkCommentable(version: { status: VersionStatus; approvedAt: Date | null }): void {
  if (!isCommentable(version)) throw new DomainError('conflict', '확정된 버전에는 댓글을 바꿀 수 없음')
}

export type DeleteBlocker = 'not-author' | 'closed' | 'resolved' | 'has-replies'

/**
 * 063 작성자는 댓글을 쓸 수 있는 버전에서 자기 댓글을, 답글이 남아 있지 않을 때 지운다.
 * 068 관리자는 버전 상태·작성자와 상관없이 지운다. 단 답글이 없고 해결되지 않은 댓글만(해결은 검토 기록이다)
 */
export function deleteBlocker(
  comment: { authorId: string; resolvedAt: Date | null },
  actor: { id: string; admin: boolean },
  liveReplies: number,
  versionOpen: boolean,
): DeleteBlocker | null {
  if (actor.admin) return liveReplies > 0 ? 'has-replies' : comment.resolvedAt ? 'resolved' : null
  // 063 순서 그대로: 확정된 버전 → 작성자 → 답글
  if (!versionOpen) return 'closed'
  if (comment.authorId !== actor.id) return 'not-author'
  if (liveReplies > 0) return 'has-replies'
  return null
}

const DELETE_ERRORS: Record<DeleteBlocker, () => DomainError> = {
  'not-author': () => new DomainError('forbidden', '본인이 쓴 댓글만 지울 수 있음'),
  closed: () => new DomainError('conflict', '확정된 버전에는 댓글을 바꿀 수 없음'),
  resolved: () => new DomainError('conflict', '해결된 댓글은 지울 수 없음'),
  'has-replies': () => new DomainError('conflict', '답글이 있는 댓글은 지울 수 없음'),
}

export function checkDeletable(...args: Parameters<typeof deleteBlocker>): void {
  const blocker = deleteBlocker(...args)
  if (blocker) throw DELETE_ERRORS[blocker]()
}
