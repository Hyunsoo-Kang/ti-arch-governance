import { describe, expect, it } from 'vitest'
import { requestedVersionNo } from './record-view'

describe('requestedVersionNo', () => {
  const versions = [{ versionNo: 1 }, { versionNo: 2 }]
  it('있는 버전 번호만 받는다', () => {
    expect(requestedVersionNo('2', versions)).toBe(2)
    expect(requestedVersionNo('3', versions)).toBeNull()
    expect(requestedVersionNo('1.5', versions)).toBeNull()
    expect(requestedVersionNo(undefined, versions)).toBeNull()
  })
})
