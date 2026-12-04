import { describe, expect, it } from 'vitest'
import { canTransition, isEditableVersion, isOpenVersion } from './version-status.js'

const at = new Date('2026-11-20T00:00:00Z')

describe('version-status', () => {
  it.each([
    ['draft', null, true],
    ['rejected', null, true],
    ['in_review', null, false],
    ['approved', null, false],
    ['draft', at, false],
  ])('%s(approvedAt=%s) 편집 가능 = %s', (status, approvedAt, expected) => {
    expect(isEditableVersion({ status, approvedAt })).toBe(expected)
  })

  it.each([
    ['draft', null, true],
    ['in_review', null, true],
    ['rejected', null, true],
    ['approved', null, false],
    ['superseded', null, false],
    ['in_review', at, false],
  ])('%s(approvedAt=%s) 진행 중 = %s', (status, approvedAt, expected) => {
    expect(isOpenVersion({ status, approvedAt })).toBe(expected)
  })
})

describe('canTransition (모든 산출물 종류가 쓰는 전이표)', () => {
  it('정해진 전이만 허용한다', () => {
    expect(canTransition('draft', 'in_review')).toBe(true)
    expect(canTransition('in_review', 'draft')).toBe(true)
    expect(canTransition('in_review', 'approved')).toBe(true)
    expect(canTransition('in_review', 'waived')).toBe(true)
    expect(canTransition('in_review', 'rejected')).toBe(true)
    expect(canTransition('rejected', 'draft')).toBe(true)
    expect(canTransition('rejected', 'in_review')).toBe(true)
  })

  it('검토를 건너뛰거나 초안·반려에서 바로 확정하는 전이는 막는다', () => {
    expect(canTransition('draft', 'approved')).toBe(false)
    expect(canTransition('draft', 'rejected')).toBe(false)
    expect(canTransition('rejected', 'approved')).toBe(false)
    expect(canTransition('draft', 'waived')).toBe(false)
    expect(canTransition('rejected', 'waived')).toBe(false)
    expect(canTransition('approved', 'draft')).toBe(false)
  })
})
