import { describe, expect, it } from 'vitest'
import {
  formatCitation,
  formatCode,
  parseCitation,
  parseCode,
  requiresArea,
  formatItemCitation,
  parseItemCitation,
} from './artifact-code.js'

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

describe('parseItemCitation (007 R5)', () => {
  it('항목 키 없는 인용과 종류별 항목 키를 읽는다', () => {
    expect(parseItemCitation('ADR-0012@v3')).toEqual({ code: 'ADR-0012', versionNo: 3, item: null })
    expect(parseItemCitation('BSL-TA-0003@v2 #7')).toEqual({
      code: 'BSL-TA-0003',
      versionNo: 2,
      item: { kind: '#', no: 7 },
    })
    expect(parseItemCitation('REV-0004@v1 C-12')?.item).toEqual({ kind: 'C', no: 12 })
    expect(parseItemCitation('REV-0004@v1 F-2')?.item).toEqual({ kind: 'F', no: 2 })
    expect(parseItemCitation('CMP-0002@v1 K-3')?.item).toEqual({ kind: 'K', no: 3 })
    expect(parseItemCitation('CMP-0002@v1 B-1')?.item).toEqual({ kind: 'B', no: 1 })
  })

  it('종류에 없는 항목 키·형식 오류를 거부한다', () => {
    for (const bad of [
      'PRN-AA-0001@v1 #1',
      'ADR-0001@v1 C-1',
      'BSL-TA-0003@v2 C-1',
      'REV-0001@v1 #1',
      'CMP-0001@v1 F-1',
      'BSL-TA-0003@v2 #0',
      'BSL-TA-0003@v2 #07',
      'BSL-TA-0003@v0 #1',
      'BSL-TA-9999@v1  #1',
      'BSL-TA-0003 #1',
      'XYZ-0001@v1',
      '',
    ])
      expect(parseItemCitation(bad), bad).toBeNull()
  })

  it('형식을 되돌려 쓴다', () => {
    for (const value of ['ADR-0012@v3', 'BSL-TA-0003@v2 #7', 'REV-0004@v1 C-12', 'CMP-0002@v1 B-1']) {
      const parsed = parseItemCitation(value)
      expect(parsed && formatItemCitation(parsed)).toBe(value)
    }
  })
})
