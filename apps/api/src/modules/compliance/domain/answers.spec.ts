import { describe, expect, it } from 'vitest'
import {
  differingKeys,
  differs,
  judgmentIssues,
  normalizeExceptions,
  rulesOf,
  selfIssues,
  selfSubmitProblems,
  unansweredRequired,
} from './answers.js'
import { emptyItem, type ItemRow } from './cmp-body.js'
import type { TemplateItem } from './templates.js'

const template = (no: number, over: Partial<TemplateItem> = {}): TemplateItem => ({
  no,
  question: `질문 ${no}`,
  guide: null,
  required: true,
  evidenceRequired: false,
  area: null,
  grounds: [],
  ...over,
})
const self = (
  key: string,
  answer: ItemRow['self']['answer'],
  over: Partial<ItemRow['self']> = {},
): ItemRow => ({
  ...emptyItem(key),
  self: { ...emptyItem(key).self, answer, ...over },
})
const judged = (
  key: string,
  value: ItemRow['judgment']['value'],
  note = '',
  over: Partial<ItemRow> = {},
): ItemRow => ({
  ...emptyItem(key),
  judgment: { value, note, citations: [] },
  ...over,
})

describe('자가 점검·판정 규칙 (data-model cmp@1.items, ComplianceTemplateVersion.items)', () => {
  const rule = rulesOf([
    template(1),
    template(2, { evidenceRequired: true }),
    template(3, { required: false }),
  ])

  it('제출 전 검사: 필수 미응답과 응답 규칙 위반을 각각 한 건으로 모은다', () => {
    expect(selfSubmitProblems([self('K-1', 'met'), self('K-3', null)], rule)).toEqual([])
    expect(selfSubmitProblems([self('K-1', null), self('K-2', 'met')], rule)).toEqual([
      { code: 'required-unanswered', message: '필수 항목에 응답해 주세요', itemKeys: ['K-1'] },
      { code: 'answer-invalid', message: 'K-2: 증빙 링크나 인용을 하나 이상 넣어 주세요', itemKeys: ['K-2'] },
    ])
  })

  it('미충족·해당 없음은 설명이 필요하다', () => {
    expect(selfIssues([self('K-1', 'unmet')], rule).map((i) => i.key)).toEqual(['K-1'])
    expect(selfIssues([self('K-1', 'na', { note: '대상 아님' })], rule)).toEqual([])
  })

  it('증빙 필요 항목을 충족으로 답하면 링크나 인용이 1개 이상 필요하다', () => {
    expect(selfIssues([self('K-2', 'met')], rule).map((i) => i.field)).toEqual(['links'])
    expect(
      selfIssues([self('K-2', 'met', { links: [{ name: '설계서', url: 'https://x/a' }] })], rule),
    ).toEqual([])
    expect(
      selfIssues(
        [self('K-2', 'met', { citations: [{ code: 'REV-0001', versionNo: 1, target: 'checklist', no: 2 }] })],
        rule,
      ),
    ).toEqual([])
  })

  it('필수 미응답이 있으면 제출할 수 없다(B-n은 항상 필수)', () => {
    const items = [self('K-1', 'met'), self('K-2', null), self('K-3', null), self('B-1', null)]
    expect(unansweredRequired(items, rule)).toEqual(['K-2', 'B-1'])
  })

  it('미준수·예외·해당 없음 판정은 의견 10자 이상', () => {
    expect(judgmentIssues([judged('K-1', 'noncompliant', '짧음')], '2027-01-01')).toHaveLength(1)
    expect(judgmentIssues([judged('K-1', 'na', '이 시스템은 배치가 없음')], '2027-01-01')).toEqual([])
    expect(judgmentIssues([judged('K-1', 'compliant')], '2027-01-01')).toEqual([])
  })

  it('예외 승인은 ADR 인용 또는 12개월 이내 자체 예외가 필요하다', () => {
    const note = '레거시 연계 일정 때문에 유예'
    expect(judgmentIssues([judged('K-1', 'exception', note)], '2027-01-01').map((i) => i.field)).toEqual([
      'exception',
    ])
    expect(
      judgmentIssues(
        [judged('K-1', 'exception', note, { exception: { kind: 'adr', adr: 'ADR-0004@v1' } })],
        '2027-01-01',
      ),
    ).toEqual([])
    const own = (expiresOn: string) =>
      judged('K-1', 'exception', note, { exception: { kind: 'own', reason: note, expiresOn } })
    expect(judgmentIssues([own('2028-01-01')], '2027-01-01')).toEqual([])
    expect(judgmentIssues([own('2028-01-02')], '2027-01-01')).toHaveLength(1)
    expect(judgmentIssues([own('2026-12-31')], '2027-01-01')).toHaveLength(1)
  })

  it('판정이 예외 승인이 아니면 예외 입력을 버린다', () => {
    const item = judged('K-1', 'compliant', '', { exception: { kind: 'adr', adr: 'ADR-0004@v1' } })
    expect(normalizeExceptions([item])[0]?.exception).toBeNull()
  })

  it('차이: 충족 ↔ 미준수, 미충족 ↔ 준수, 해당 없음 ↔ 그 밖', () => {
    expect(differs('met', 'noncompliant')).toBe(true)
    expect(differs('unmet', 'compliant')).toBe(true)
    expect(differs('unmet', 'exception')).toBe(false)
    expect(differs('na', 'compliant')).toBe(true)
    expect(differs('met', 'compliant')).toBe(false)
    expect(differs(null, 'compliant')).toBe(false)
    const items = [
      { ...self('K-1', 'met'), judgment: { value: 'noncompliant' as const, note: '', citations: [] } },
      { ...self('K-2', 'met'), judgment: { value: 'compliant' as const, note: '', citations: [] } },
    ]
    expect(differingKeys(items)).toEqual(['K-1'])
  })
})
