import { describe, expect, it } from 'vitest'
import { alignAnswers, type RevBody } from './rev-body.js'
import { reviewReadiness } from './readiness.js'
import type { ChecklistItem } from './templates.js'

const item = (no: number, over: Partial<ChecklistItem> = {}): ChecklistItem => ({
  no,
  question: `q${no}`,
  guide: null,
  required: true,
  evidenceRequired: false,
  grounds: [],
  ...over,
})
const items = [item(1), item(2, { evidenceRequired: true }), item(3, { required: false })]
const body = (answers: RevBody['answers'], over: Partial<RevBody> = {}): RevBody => ({
  summary: '요약',
  technologyIds: ['01900000-0000-7000-8000-000000000009'],
  links: [],
  templates: { checklistVersionId: 'x', approvalLineVersionId: 'y' },
  answers,
  division: 'FIN',
  ...over,
})
const run = (b: RevBody, extra: Partial<Parameters<typeof reviewReadiness>[0]> = {}) =>
  reviewReadiness({ body: b, items, groundsCount: 1, retiredGrounds: [], pendingGates: [], ...extra })
const codes = (r: ReturnType<typeof reviewReadiness>) => r.problems.map((p) => p.code)

describe('사전 검사 (FR-012·FR-014)', () => {
  it('필수 미응답을 항목 번호와 함께 막는다', () => {
    const r = run(body(alignAnswers([], [1, 2, 3])))
    expect(r.problems.find((p) => p.code === 'required-unanswered')?.itemNos).toEqual([1, 2])
  })

  it('미충족·해당 없음은 설명, 증빙 필요 항목 충족은 증빙이 필요하다', () => {
    const r = run(
      body([
        { itemNo: 1, answer: 'unmet', note: ' ', evidence: [] },
        { itemNo: 2, answer: 'met', note: '', evidence: [] },
        { itemNo: 3, answer: null, note: '', evidence: [] },
      ]),
    )
    expect(codes(r)).toEqual(['note-missing', 'evidence-missing'])
    expect(r.warnings.map((w) => w.code)).toContain('unmet-answers')
  })

  it('모두 채우면 통과하고, 앞 게이트·대체된 근거·빈 요약은 막는다', () => {
    const done = body([
      { itemNo: 1, answer: 'met', note: '', evidence: [] },
      { itemNo: 2, answer: 'met', note: '', evidence: [{ name: '설계서', url: 'https://x' }] },
      { itemNo: 3, answer: null, note: '', evidence: [] },
    ])
    expect(run(done).problems).toEqual([])
    expect(codes(run(done, { pendingGates: ['착수'] }))).toEqual(['previous-gate'])
    expect(codes(run(done, { retiredGrounds: ['BSL-TA-0001@v1'] }))).toEqual(['grounds-retired'])
    expect(codes(run({ ...done, summary: '' }))).toEqual(['summary-empty'])
    expect(run(done, { groundsCount: 0 }).warnings.map((w) => w.code)).toEqual(['grounds-empty'])
  })
})
