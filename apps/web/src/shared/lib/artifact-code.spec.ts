import { describe, expect, it } from 'vitest'
import { artifactTypeOf } from './artifact-code'

describe('artifactTypeOf', () => {
  it('원칙·기준선은 영역 표기가 있어야 한다', () => {
    expect(artifactTypeOf('PRN-TA-0001')).toBe('PRN')
    expect(artifactTypeOf('BSL-DA-0012')).toBe('BSL')
    expect(artifactTypeOf('PRN-0001')).toBeNull()
  })

  it('ADR·리뷰·평가는 영역 표기가 없다', () => {
    expect(artifactTypeOf('ADR-0003')).toBe('ADR')
    expect(artifactTypeOf('CMP-0001')).toBe('CMP')
    expect(artifactTypeOf('ADR-TA-0003')).toBeNull()
  })

  it('형식이 다르면 null', () => {
    expect(artifactTypeOf('PRN-TA-1')).toBeNull()
    expect(artifactTypeOf('XYZ-0001')).toBeNull()
  })
})
