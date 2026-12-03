import { describe, expect, it } from 'vitest'
import { groundStateOf, needsReviewCauses, supersedeStatusOf } from './adr-view-rules.js'
import type { GroundView } from './adr-view-types.js'

const ground = (patch: Partial<GroundView>): GroundView => ({
  citation: 'PRN-TA-0001@v1',
  kind: 'principle',
  code: 'PRN-TA-0001',
  versionNo: 1,
  itemNo: null,
  name: '원칙',
  technology: null,
  level: null,
  state: 'current',
  latestVersionNo: 1,
  ...patch,
})

describe('adr-view-rules', () => {
  it('근거 상태: 산출물 폐기·고정 버전 폐기·대체', () => {
    expect(groundStateOf('deprecated', 'approved')).toBe('deprecated')
    expect(groundStateOf('active', 'deprecated')).toBe('deprecated')
    expect(groundStateOf('active', 'superseded')).toBe('superseded')
    expect(groundStateOf('active', undefined)).toBe('current')
  })

  it('대체 대상 상태: 대체됨 > 폐기 > 승인 > 작성 중', () => {
    expect(supersedeStatusOf(true, { lifecycle: 'deprecated', approvedVersionNo: 1 })).toBe('superseded_by')
    expect(supersedeStatusOf(false, { lifecycle: 'deprecated', approvedVersionNo: 1 })).toBe('deprecated')
    expect(supersedeStatusOf(false, { lifecycle: 'active', approvedVersionNo: 2 })).toBe('approved')
    expect(supersedeStatusOf(false, { lifecycle: 'active', approvedVersionNo: null })).toBe('draft')
  })

  it('재검토 원인: 개정·폐기된 근거는 코드마다 한 번, 상태가 바뀐 대체 대상', () => {
    const causes = needsReviewCauses(
      [
        ground({ latestVersionNo: 2 }),
        ground({ citation: 'PRN-TA-0001@v1 dup', latestVersionNo: 2 }),
        ground({ code: 'BSL-TA-0003', kind: 'baseline-item', state: 'deprecated' }),
        ground({ code: 'PRN-TA-0009' }),
      ],
      [
        { code: 'ADR-0001', versionNo: 1, title: '', status: 'superseded_by' },
        { code: 'ADR-0002', versionNo: 1, title: '', status: 'approved' },
      ],
    )
    expect(causes).toEqual([
      '근거 원칙 PRN-TA-0001이 v2로 개정됨',
      '근거 기준선 BSL-TA-0003이 폐기됨',
      '대체 대상 ADR-0001의 상태가 바뀜',
    ])
  })
})
