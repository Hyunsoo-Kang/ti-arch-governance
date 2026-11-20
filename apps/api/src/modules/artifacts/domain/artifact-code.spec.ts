import { describe, expect, it } from 'vitest'
import { formatCitation, formatCode, parseCitation, parseCode, requiresArea } from './artifact-code.js'

describe('산출물 ID', () => {
  it('원칙·기준선은 영역이 들어가고 나머지는 들어가지 않는다', () => {
    expect(requiresArea('PRN')).toBe(true)
    expect(requiresArea('BSL')).toBe(true)
    expect(requiresArea('ADR')).toBe(false)
    expect(formatCode('PRN', 'AA', 7)).toBe('PRN-AA-0007')
    expect(formatCode('ADR', null, 46)).toBe('ADR-0046')
    expect(() => formatCode('PRN', null, 1)).toThrow()
    expect(() => formatCode('ADR', 'TA', 1)).toThrow()
  })

  it('4자리로 0을 채우고 9999를 넘으면 자릿수를 늘린다', () => {
    expect(formatCode('REV', null, 1)).toBe('REV-0001')
    expect(formatCode('CMP', null, 9999)).toBe('CMP-9999')
    expect(formatCode('BSL', 'DA', 10000)).toBe('BSL-DA-10000')
  })

  it('형식에 맞는 ID만 해석한다', () => {
    expect(parseCode('PRN-AA-0007')).toEqual({ type: 'PRN', area: 'AA', seq: 7 })
    expect(parseCode('ADR-10000')).toEqual({ type: 'ADR', area: null, seq: 10000 })
    for (const bad of [
      'PRN-0007',
      'ADR-TA-0001',
      'ADR-007',
      'ADR-00001',
      'ADR-0000',
      'XYZ-0001',
      'prn-aa-0001',
    ])
      expect(parseCode(bad)).toBeNull()
  })

  it('CODE@vN 인용을 만들고 해석한다', () => {
    expect(formatCitation('PRN-AA-0007', 3)).toBe('PRN-AA-0007@v3')
    expect(parseCitation('PRN-AA-0007@v3')).toEqual({ code: 'PRN-AA-0007', versionNo: 3 })
    for (const bad of ['PRN-AA-0007', 'PRN-AA-0007@v0', 'PRN-AA-0007@3', 'ADR-AA-0001@v1'])
      expect(parseCitation(bad)).toBeNull()
  })
})
