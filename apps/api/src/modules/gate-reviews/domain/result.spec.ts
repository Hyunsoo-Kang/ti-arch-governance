import { describe, expect, it } from 'vitest'
import { checkResult, resultAfterFindings } from './result.js'

describe('리뷰 결과 (FR-018·FR-025)', () => {
  it('조건부 통과는 열린 지적사항이 있어야 한다', () => {
    expect(() => checkResult('conditional', [])).toThrow(expect.objectContaining({ code: 'result-invalid' }))
    expect(checkResult('conditional', [{ severity: 'low' }])).toBe('conditional')
  })

  it('열린 높음 지적사항이 있으면 통과를 고를 수 없다', () => {
    expect(() => checkResult('pass', [{ severity: 'high' }])).toThrow(
      expect.objectContaining({ code: 'result-invalid' }),
    )
    expect(checkResult('pass', [{ severity: 'medium' }])).toBe('pass')
    expect(() => checkResult(undefined, [])).toThrow(expect.objectContaining({ code: 'result-invalid' }))
  })

  it('조건부 통과는 열린 지적사항이 0이 되면 통과가 된다', () => {
    expect(resultAfterFindings('conditional', 1)).toBe('conditional')
    expect(resultAfterFindings('conditional', 0)).toBe('pass')
    expect(resultAfterFindings('pass', 0)).toBe('pass')
    expect(resultAfterFindings(null, 0)).toBeNull()
  })
})
