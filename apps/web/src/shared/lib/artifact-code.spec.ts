import { describe, expect, it } from 'vitest'
import { artifactTypeOf, parseCitation } from './artifact-code'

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

describe('parseCitation', () => {
  it('코드·버전·항목 번호를 읽는다', () => {
    expect(parseCitation(' BSL-TA-0003@v2 #7 ')).toEqual({
      code: 'BSL-TA-0003',
      type: 'BSL',
      versionNo: 2,
      itemNo: 7,
      rest: '',
    })
  })

  it('뒤에 이어진 글은 rest로 남긴다', () => {
    expect(parseCitation('ADR-0046@v3 메시지 브로커 선택')).toMatchObject({
      code: 'ADR-0046',
      versionNo: 3,
      itemNo: null,
      rest: '메시지 브로커 선택',
    })
  })

  it('버전이 없거나 코드 형식이 다르면 null', () => {
    expect(parseCitation('ADR-0046')).toBeNull()
    expect(parseCitation('PRN-0001@v1')).toBeNull()
    expect(parseCitation('ADR-0046@v0')).toBeNull()
    expect(parseCitation('아무 글')).toBeNull()
  })
})
