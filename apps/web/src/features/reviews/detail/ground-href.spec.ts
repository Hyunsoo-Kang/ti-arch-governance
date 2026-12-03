import { describe, expect, it } from 'vitest'
import { groundHref } from './ground-href'

describe('groundHref', () => {
  it('코드 접두어로 영역 화면을 고른다', () => {
    expect(groundHref({ code: 'PRN-AA-001', versionNo: 2 })).toBe('/principles/PRN-AA-001?v=2')
    expect(groundHref({ code: 'BSL-TA-003', versionNo: 1 })).toBe('/baselines/BSL-TA-003?v=1')
    expect(groundHref({ code: 'ADR-0007', versionNo: 4 })).toBe('/adrs/ADR-0007?v=4')
    expect(groundHref({ code: 'REV-0001', versionNo: 3 })).toBe('/reviews/REV-0001?v=3')
  })
})
