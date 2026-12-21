import { describe, expect, it } from 'vitest'
import { escapeLike, matchTerms } from './term-match.js'

const source = {
  code: 'REV-0001',
  title: '카드정산시스템 착수 리뷰',
  names: ['카드정산시스템'],
  parts: [
    { key: 'C-1', text: '표준 OS를 따른다.' },
    { key: 'F-1', text: '암호화 키 교체 주기 미정' },
  ],
}

describe('낱말 대조 (070 FR-005, FR-007)', () => {
  it('낱말마다 제목과 그 밖을 나누고 맞은 항목 번호를 낸다', () => {
    expect(matchTerms([['카드'], ['암호화'], ['없는말']], source)).toEqual({
      hits: [
        { title: true, text: true },
        { title: false, text: true },
        { title: false, text: false },
      ],
      matchedIn: ['F-1'],
    })
  })
  it('같은 뜻의 이름은 하나만 맞아도 맞은 것이고 대소문자를 가리지 않는다', () => {
    expect(matchTerms([['운영체제', 'os']], source)?.matchedIn).toEqual(['C-1'])
  })
  it('코드 앞부분은 제목에 맞은 것으로 본다', () => {
    expect(matchTerms([['rev-0001']], source)?.hits).toEqual([{ title: true, text: false }])
  })
  it('하나도 안 맞으면 null', () => {
    expect(matchTerms([['없는말']], source)).toBeNull()
  })
  it('LIKE 특수 글자를 글자 그대로 찾는다', () => {
    expect(escapeLike('100%_\\')).toBe('100\\%\\_\\\\')
  })
})
