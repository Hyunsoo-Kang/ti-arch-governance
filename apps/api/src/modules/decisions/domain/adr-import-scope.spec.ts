import { describe, expect, it } from 'vitest'
import { parseAdrImportScope } from './adr-import-scope.js'

describe('ADR 업로드 적용 범위', () => {
  it.each(['금융, 항공', 'fin,AIR', ' AIR, 금융, FIN '])('부문 입력 %s를 정규화한다', (value) => {
    expect(parseAdrImportScope(value)).toEqual({ kind: 'divisions', codes: ['AIR', 'FIN'] })
  })

  it.each(['전사 공통', 'COMMON'])('전사 공통을 인식한다', (value) => {
    expect(parseAdrImportScope(value)).toEqual({ kind: 'common' })
  })

  it.each(['', '금융,', '전사 공통, 금융', 'COMMON,AIR', '영업'])('잘못된 입력 %s를 거부한다', (value) => {
    expect(parseAdrImportScope(value)).toBeNull()
  })
})
