import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkPrincipleTransition, type VersionStatus } from './principle-rules.js'

const codeOf = (from: VersionStatus, to: VersionStatus, inside = true) => {
  try {
    checkPrincipleTransition(from, to, inside)
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('원칙 상태 전이 (FR-008)', () => {
  it('정해진 전이만 허용한다', () => {
    expect(codeOf('draft', 'in_review')).toBeNull()
    expect(codeOf('in_review', 'draft')).toBeNull()
    expect(codeOf('in_review', 'approved')).toBeNull()
    expect(codeOf('in_review', 'rejected')).toBeNull()
    expect(codeOf('rejected', 'draft')).toBeNull()
    expect(codeOf('rejected', 'in_review')).toBeNull()
  })

  it('검토를 건너뛰거나 예외 승인으로 가는 전이는 막는다', () => {
    expect(codeOf('draft', 'approved')).toBe('conflict')
    expect(codeOf('draft', 'rejected')).toBe('conflict')
    expect(codeOf('rejected', 'approved')).toBe('conflict')
    expect(codeOf('in_review', 'waived')).toBe('conflict')
  })

  it('원칙 화면을 거치지 않은 직접 전이·폐기는 막는다', () => {
    expect(codeOf('draft', 'in_review', false)).toBe('forbidden')
    expect(codeOf('approved', 'deprecated', false)).toBe('forbidden')
    expect(codeOf('approved', 'deprecated')).toBeNull()
  })
})
