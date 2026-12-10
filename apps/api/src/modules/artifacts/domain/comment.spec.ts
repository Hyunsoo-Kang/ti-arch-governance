import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  checkCommentBody,
  checkCommentable,
  checkDeletable,
  checkReplyTarget,
  checkResolvable,
  deleteBlocker,
} from './comment.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('버전 댓글 규칙 (FR-011a·FR-011b)', () => {
  it('본문은 공백을 뺀 1자 이상 4,000자 이하다', () => {
    expect(checkCommentBody('  좋아요  ')).toBe('좋아요')
    expect(codeOf(() => checkCommentBody('   '))).toBe('validation')
    expect(codeOf(() => checkCommentBody('가'.repeat(4001)))).toBe('validation')
    expect(checkCommentBody('가'.repeat(4000))).toHaveLength(4000)
  })

  it('답글은 같은 버전의 최상위 댓글에만 단다', () => {
    expect(codeOf(() => checkReplyTarget({ versionId: 'v1', parentId: null }, 'v1'))).toBeNull()
    expect(codeOf(() => checkReplyTarget({ versionId: 'v1', parentId: 'c0' }, 'v1'))).toBe('validation')
    expect(codeOf(() => checkReplyTarget({ versionId: 'v2', parentId: null }, 'v1'))).toBe('validation')
  })

  it('해결 표시는 최상위 댓글만 바꾼다', () => {
    expect(codeOf(() => checkResolvable({ parentId: null }))).toBeNull()
    expect(codeOf(() => checkResolvable({ parentId: 'c0' }))).toBe('validation')
  })

  it('승인·대체·폐기된 버전에는 댓글을 쓰거나 해결을 바꿀 수 없다', () => {
    expect(codeOf(() => checkCommentable({ status: 'in_review', approvedAt: null }))).toBeNull()
    expect(codeOf(() => checkCommentable({ status: 'rejected', approvedAt: null }))).toBeNull()
    expect(codeOf(() => checkCommentable({ status: 'approved', approvedAt: new Date() }))).toBe('conflict')
    expect(codeOf(() => checkCommentable({ status: 'superseded', approvedAt: new Date() }))).toBe('conflict')
    expect(codeOf(() => checkCommentable({ status: 'deprecated', approvedAt: null }))).toBe('conflict')
  })
})

describe('댓글 삭제 규칙 (063·068)', () => {
  const mine = { authorId: 'me', resolvedAt: null }
  const me = { id: 'me', admin: false }
  const admin = { id: 'boss', admin: true }

  it('작성자는 열린 버전에서 답글이 없으면 지울 수 있다', () => {
    expect(deleteBlocker(mine, me, 0, true)).toBeNull()
    expect(codeOf(() => checkDeletable(mine, me, 0, true))).toBeNull()
    // 063 그대로: 작성자는 해결된 자기 댓글도 열린 버전에서 지운다
    expect(deleteBlocker({ ...mine, resolvedAt: new Date() }, me, 0, true)).toBeNull()
  })
  it('다른 사람 댓글은 지울 수 없다', () => {
    expect(codeOf(() => checkDeletable(mine, { id: 'other', admin: false }, 0, true))).toBe('forbidden')
  })
  it('작성자도 확정된 버전에서는 지울 수 없다', () => {
    expect(codeOf(() => checkDeletable(mine, me, 0, false))).toBe('conflict')
  })
  it('답글이 남아 있으면 누구도 지울 수 없다', () => {
    expect(deleteBlocker(mine, me, 1, true)).toBe('has-replies')
    expect(deleteBlocker(mine, admin, 2, false)).toBe('has-replies')
  })
  it('관리자는 버전 상태·작성자와 상관없이 지우되 해결된 댓글은 못 지운다', () => {
    expect(deleteBlocker(mine, admin, 0, false)).toBeNull()
    expect(deleteBlocker(mine, admin, 0, true)).toBeNull()
    expect(codeOf(() => checkDeletable({ ...mine, resolvedAt: new Date() }, admin, 0, false))).toBe(
      'conflict',
    )
  })
})
