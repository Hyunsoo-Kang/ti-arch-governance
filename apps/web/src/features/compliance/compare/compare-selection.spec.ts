import { describe, expect, it } from 'vitest'
import { selectComparison, versionHref } from './compare-selection'

const reader = (q: Record<string, string>) => (key: string) => q[key]

describe('평가 비교 선택', () => {
  it('기본은 직전 버전과 최신 버전', () => {
    expect(selectComparison('CMP-0001', [1, 2, 3], reader({}))).toEqual({ a: 2, b: 3, other: null })
  })

  it('없는 버전은 기본값으로, 자기 자신은 다른 평가로 받지 않는다', () => {
    expect(selectComparison('CMP-0001', [1, 2], reader({ a: '9', other: 'CMP-0001' }))).toEqual({
      a: 1,
      b: 2,
      other: null,
    })
  })

  it('다른 평가와 비교하면 a만 고른다', () => {
    const selection = selectComparison('CMP-0001', [1, 2], reader({ other: 'CMP-0002' }))
    expect(selection).toEqual({ a: 2, b: 2, other: 'CMP-0002' })
    expect(versionHref('CMP-0001', selection, 'a', 1)).toBe('/compliance/CMP-0001/compare?a=1&other=CMP-0002')
  })

  it('버전 비교 주소는 a·b를 함께 싣는다', () => {
    expect(versionHref('CMP-0001', { a: 1, b: 3, other: null }, 'b', 2)).toBe(
      '/compliance/CMP-0001/compare?a=1&b=2',
    )
  })
})
