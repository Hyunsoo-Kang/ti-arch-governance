import { describe, expect, it } from 'vitest'
import type { Judgment } from './cmp-body.js'
import { rateText, scoreOf } from './score.js'

const rows = (values: (Judgment | null)[]) => values.map((value, i) => ({ key: `K-${i + 1}`, value }))
const none = new Set<string>()

describe('준수율·등급 (data-model ComplianceVersion.rate·grade·counts, ComplianceTemplateVersion.passThreshold)', () => {
  it('해당 없음 2·준수 6·예외 1·미준수 1(필수 아님) → 87.5%, 부분 준수', () => {
    const items = rows([
      'na',
      'na',
      'compliant',
      'compliant',
      'compliant',
      'compliant',
      'compliant',
      'compliant',
      'exception',
      'noncompliant',
    ])
    const score = scoreOf(items, { requiredKeys: none, threshold: 900 })
    expect(score.rate).toBe(875)
    expect(rateText(score.rate)).toBe('87.5%')
    expect(score.grade).toBe('partial')
    expect(score.counts).toEqual({ compliant: 6, noncompliant: 1, exception: 1, na: 2, total: 10 })
  })

  it('천분율 반올림: 2/3 = 66.7%', () => {
    expect(
      scoreOf(rows(['compliant', 'compliant', 'noncompliant']), { requiredKeys: none, threshold: 900 }).rate,
    ).toBe(667)
  })

  it('분모가 0이면 준수율·등급이 없다', () => {
    const score = scoreOf(rows(['na', 'na']), { requiredKeys: none, threshold: 900 })
    expect(score.rate).toBeNull()
    expect(score.grade).toBeNull()
  })

  it('필수 항목(B-n 포함) 미준수가 있으면 준수율과 무관하게 미준수 등급', () => {
    const items = [
      ...rows(Array.from({ length: 19 }, () => 'compliant' as const)),
      { key: 'B-1', value: 'noncompliant' as const },
    ]
    const score = scoreOf(items, { requiredKeys: new Set(['B-1']), threshold: 900 })
    expect(score.rate).toBe(950)
    expect(score.grade).toBe('noncompliant')
  })

  it('기준값 경계: 899는 부분 준수, 900은 준수', () => {
    const at = (compliant: number, total: number) =>
      scoreOf(
        rows([
          ...Array.from({ length: compliant }, () => 'compliant' as const),
          ...Array.from({ length: total - compliant }, () => 'noncompliant' as const),
        ]),
        { requiredKeys: none, threshold: 900 },
      )
    expect(at(899, 1000)).toMatchObject({ rate: 899, grade: 'partial' })
    expect(at(900, 1000)).toMatchObject({ rate: 900, grade: 'compliant' })
  })

  it('판정하지 않은 항목은 분모에 넣지 않는다(미리보기)', () => {
    const score = scoreOf(rows(['compliant', null]), { requiredKeys: none, threshold: 900 })
    expect(score.rate).toBe(1000)
    expect(score.counts.total).toBe(2)
  })
})
