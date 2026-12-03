import { describe, expect, it } from 'vitest'
import { isEditableVersion, isOpenVersion } from './version-status.js'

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
