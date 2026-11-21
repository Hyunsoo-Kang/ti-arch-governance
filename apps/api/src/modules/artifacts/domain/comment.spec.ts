import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkCommentBody, checkCommentable, checkReplyTarget, checkResolvable } from './comment.js'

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
