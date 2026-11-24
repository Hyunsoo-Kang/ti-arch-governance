import { describe, expect, it } from 'vitest'
import { alignAnswers, answerSummary, checkBody, checkTitle, type RevBody } from './rev-body.js'

const ids = {
  checklistVersionId: '01900000-0000-7000-8000-000000000001',
  approvalLineVersionId: '01900000-0000-7000-8000-000000000002',
}
const body = (over: Partial<RevBody> = {}): RevBody => ({
  summary: '설계 요약',
  technologyIds: [],
  links: [],
  templates: ids,
  answers: alignAnswers([], [1, 2]),
  division: 'FIN',
  ...over,
})

describe('rev@1 본문 (data-model rev@1.*)', () => {
  it('응답 항목 집합은 고정된 체크리스트 항목과 같아야 한다', () => {
    expect(checkBody(body(), [1, 2]).answers).toHaveLength(2)
    expect(() => checkBody(body(), [1, 2, 3])).toThrow()
  })

  it('링크는 http·https만, 증빙은 5개까지', () => {
    expect(() => checkBody(body({ links: [{ name: '설계서', url: 'ftp://x' }] }), [1, 2])).toThrow()
    expect(
      checkBody(body({ links: [{ name: '설계서', url: 'https://wiki/x' }] }), [1, 2]).links,
    ).toHaveLength(1)
    const evidence = Array.from({ length: 6 }, (_, i) => ({ name: `e${i}`, url: 'https://x' }))
    expect(() =>
      checkBody(
        body({ answers: [{ itemNo: 1, answer: 'met', note: '', evidence }, ...alignAnswers([], [2])] }),
        [1, 2],
      ),
    ).toThrow()
  })

  it('재리뷰 맞춤: 새 항목은 미응답, 사라진 항목은 버리고, 남은 항목은 응답을 유지한다', () => {
    const kept = alignAnswers(
      [
        { itemNo: 1, answer: 'met', note: 'ok', evidence: [] },
        { itemNo: 2, answer: 'na', note: 'x', evidence: [] },
      ],
      [1, 3],
    )
    expect(kept).toEqual([
      { itemNo: 1, answer: 'met', note: 'ok', evidence: [] },
      { itemNo: 3, answer: null, note: '', evidence: [] },
    ])
  })

  it('응답 요약과 제목 길이', () => {
    expect(
      answerSummary([
        { itemNo: 1, answer: 'met', note: '', evidence: [] },
        { itemNo: 2, answer: null, note: '', evidence: [] },
      ]),
    ).toEqual({
      met: 1,
      unmet: 0,
      na: 0,
      unanswered: 1,
    })
    expect(() => checkTitle('x'.repeat(121))).toThrow()
  })
})
