import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ensureNoStaleReferences, ensureReferenceable, needsReviewAfterApproval } from './reference.js'

const code = (fn: () => void) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : 'other'
  }
}

describe('참조 규칙', () => {
  it('대체·폐기된 대상은 새로 참조할 수 없다', () => {
    expect(code(() => ensureReferenceable({ lifecycle: 'active', status: 'approved' }))).toBeNull()
    expect(code(() => ensureReferenceable({ lifecycle: 'active', status: 'draft' }))).toBeNull()
    expect(code(() => ensureReferenceable({ lifecycle: 'active', status: 'superseded' }))).toBe(
      'invalid-reference',
    )
    expect(code(() => ensureReferenceable({ lifecycle: 'active', status: 'deprecated' }))).toBe(
      'invalid-reference',
    )
    expect(code(() => ensureReferenceable({ lifecycle: 'deprecated', status: 'approved' }))).toBe(
      'invalid-reference',
    )
  })

  it('그런 대상을 참조하고 있으면 승인할 수 없다', () => {
    expect(code(() => ensureNoStaleReferences([{ lifecycle: 'active', status: 'approved' }]))).toBeNull()
    expect(
      code(() =>
        ensureNoStaleReferences([
          { lifecycle: 'active', status: 'approved' },
          { lifecycle: 'active', status: 'superseded' },
        ]),
      ),
    ).toBe('invalid-reference')
  })

  it('상위의 더 새 버전이 승인되면 고정된 참조는 재검토가 필요하다', () => {
    expect(needsReviewAfterApproval(1, 2)).toBe(true)
    expect(needsReviewAfterApproval(2, 2)).toBe(false)
  })
})
