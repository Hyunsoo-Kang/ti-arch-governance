import { describe, expect, it } from 'vitest'
import { type CmpBody, CMP_SCHEMA, emptyItem, type ItemRow } from './cmp-body.js'
import { addMonths, expiryProblem, isExpired, maxExpiry } from './exception.js'
import { assessmentReadiness } from './readiness.js'

const NOTE = '근거 확인 결과 기준 미달입니다'
const judged = (key: string, value: ItemRow['judgment']['value'], over: Partial<ItemRow> = {}): ItemRow => ({
  ...emptyItem(key),
  judgment: { value, note: value === 'compliant' ? '' : NOTE, citations: [] },
  ...over,
})
const body = (items: ItemRow[], technologies = 1): CmpBody => ({
  schema: CMP_SCHEMA,
  technologies: Array.from({ length: technologies }, (_, i) => ({
    technologyId: `0190a0a0-0000-7000-8000-00000000000${i}`,
    source: 'manual' as const,
  })),
  removedTechnologies: [],
  baselineItems: [],
  nextBaselineNo: 1,
  items,
})
const run = (items: ItemRow[], over: Partial<Parameters<typeof assessmentReadiness>[0]> = {}) =>
  assessmentReadiness({
    body: body(items),
    selfPending: false,
    actionItemKeys: new Set(),
    retiredGrounds: [],
    today: '2027-01-15',
    ...over,
  })
const codes = (r: ReturnType<typeof assessmentReadiness>) => r.problems.map((p) => p.code)

describe('사전 검사 (FR-027, data-model cmp@1.items·ComplianceException.expiresOn)', () => {
  it('모두 채우면 막는 문제가 없다', () => {
    expect(codes(run([judged('K-1', 'compliant')]))).toEqual([])
  })

  it('자가 점검 미제출, 판정 누락, 의견 누락을 막는다', () => {
    expect(codes(run([judged('K-1', 'compliant')], { selfPending: true }))).toEqual(['self-check-pending'])
    expect(codes(run([emptyItem('K-1')]))).toEqual(['judgment-missing'])
    const short = judged('K-1', 'na')
    short.judgment.note = '짧음'
    expect(codes(run([short]))).toEqual(['note-missing'])
  })

  it('예외 근거 없음, 자체 예외 만료일이 승인일 + 12개월 초과면 막는다', () => {
    expect(codes(run([judged('K-1', 'exception')]))).toEqual(['exception-missing'])
    const own = (expiresOn: string) =>
      judged('K-1', 'exception', { exception: { kind: 'own', reason: NOTE, expiresOn } })
    expect(codes(run([own('2028-01-15')]))).toEqual([])
    expect(codes(run([own('2028-01-16')]))).toEqual(['exception-expiry'])
  })

  it('시정 조치 없는 미준수를 막는다', () => {
    expect(codes(run([judged('K-1', 'noncompliant')]))).toEqual(['action-missing'])
    expect(codes(run([judged('K-1', 'noncompliant')], { actionItemKeys: new Set(['K-1']) }))).toEqual([])
  })

  it('대체·폐기된 근거·증빙을 막는다', () => {
    expect(codes(run([judged('K-1', 'compliant')], { retiredGrounds: ['BSL-TA-0003@v1'] }))).toEqual([
      'grounds-retired',
    ])
  })

  it('경고: 사용 기술 0, 자가 점검과 판정 차이', () => {
    const differ = {
      ...judged('K-1', 'noncompliant'),
      self: { ...emptyItem('K-1').self, answer: 'met' as const },
    }
    const r = assessmentReadiness({
      body: body([differ], 0),
      selfPending: false,
      actionItemKeys: new Set(['K-1']),
      retiredGrounds: [],
      today: '2027-01-15',
    })
    expect(r.problems).toEqual([])
    expect(r.warnings.map((w) => w.code)).toEqual(['technologies-empty', 'self-differs'])
  })
})

describe('예외 기한 (research C13·C19)', () => {
  it('12개월 상한과 월말 보정', () => {
    expect(maxExpiry('2027-01-15')).toBe('2028-01-15')
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
  })

  it('만료일은 오늘 이후·상한 이내만, 만료일 다음 날부터 만료', () => {
    expect(expiryProblem('2027-01-14', '2027-01-15')).not.toBeNull()
    expect(expiryProblem('2027-01-15', '2027-01-15')).toBeNull()
    expect(isExpired('2027-01-15', '2027-01-15')).toBe(false)
    expect(isExpired('2027-01-14', '2027-01-15')).toBe(true)
    expect(isExpired(null, '2027-01-15')).toBe(false)
  })
})
