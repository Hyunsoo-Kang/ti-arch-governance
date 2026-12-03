import { describe, expect, it } from 'vitest'
import { addMonths, cleanLinks, differs, parseVersionCitation } from './answer-rules'
import { exceptionProblem } from './judgment-model'

describe('답변 규칙', () => {
  it('자체 답변과 판정이 어긋나는지 서버 규칙대로 본다', () => {
    expect(differs('met', 'compliant')).toBe(false)
    expect(differs('unmet', 'exception')).toBe(false)
    expect(differs('met', 'noncompliant')).toBe(true)
    expect(differs(null, 'na')).toBe(false)
  })

  it('월을 더할 때 월말로 보정한다', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-11-15', 12)).toBe('2027-11-15')
  })

  it('버전 인용만 해석한다', () => {
    expect(parseVersionCitation(' ADR-0046@v2 ')).toEqual({
      code: 'ADR-0046',
      versionNo: 2,
      target: 'version',
    })
    expect(parseVersionCitation('ADR-0046')).toBeNull()
  })

  it('주소가 아닌 링크는 버리고 이름이 없으면 주소로 채운다', () => {
    expect(
      cleanLinks([
        { name: '', url: ' https://a.example/x ' },
        { name: 'bad', url: 'ftp://b' },
      ]),
    ).toEqual([{ name: 'https://a.example/x', url: 'https://a.example/x' }])
  })

  it('예외 입력의 첫 문제를 돌려준다', () => {
    const today = '2026-03-10'
    expect(exceptionProblem(null, today)).toBe('needChoice')
    expect(exceptionProblem({ kind: 'adr', adr: '' }, today)).toBe('needAdr')
    expect(exceptionProblem({ kind: 'own', reason: '짧음', expiresOn: '2026-04-01' }, today)).toBe(
      'reasonShort',
    )
    expect(exceptionProblem({ kind: 'own', reason: '충분히 긴 예외 사유입니다', expiresOn: '' }, today)).toBe(
      'needExpiry',
    )
    expect(
      exceptionProblem({ kind: 'own', reason: '충분히 긴 예외 사유입니다', expiresOn: '2027-03-11' }, today),
    ).toBe('expiryRange')
    expect(
      exceptionProblem({ kind: 'own', reason: '충분히 긴 예외 사유입니다', expiresOn: '2027-03-10' }, today),
    ).toBeNull()
  })
})
