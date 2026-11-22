import { describe, expect, it } from 'vitest'
import type { BaselineItem } from './baseline-body.js'
import { readiness, type ReadinessInput } from './readiness.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

const input = (items: BaselineItem[], overrides: Partial<ReadinessInput> = {}): ReadinessInput => ({
  name: '클라우드 기준선',
  body: { overview: '', scope: { kind: 'divisions', codes: ['FIN'] }, items },
  grounds: [{ citation: 'PRN-TA-0001@v1', covers: true }],
  baseItems: null,
  today: '2026-11-22',
  resolve: (id) => id,
  ...overrides,
})
const types = (i: ReadinessInput) => readiness(i).map((p) => [p.type, p.itemNos, p.blocking])

describe('검토 요청 사전 검사 (data-model 검증 규칙 요약)', () => {
  it('문제가 없으면 빈 목록이다', () => {
    expect(readiness(input([item(1, PG)]))).toEqual([])
  })

  it('이름·근거·항목이 비면 incomplete', () => {
    expect(types(input([], { name: ' ', grounds: [] }))).toEqual([['incomplete', [], true]])
  })

  it('근거가 범위를 덮지 않으면 grounds-scope', () => {
    expect(types(input([item(1, PG)], { grounds: [{ citation: 'PRN-TA-0002@v1', covers: false }] }))).toEqual(
      [['grounds-scope', [], true]],
    )
  })

  it('같은 기술 범위가 겹치면 item-overlap', () => {
    expect(types(input([item(1, JAVA, { minVersion: '17' }), item(2, JAVA, { minVersion: '21' })]))).toEqual([
      ['item-overlap', [1, 2], true],
    ])
  })

  it('퇴출 예정에 기한이 없거나 오늘 이전이면 sunset-date', () => {
    expect(
      types(
        input([
          item(1, ORACLE, { level: 'sunset', sunsetOn: null, replacementNo: 3 }),
          item(2, JAVA, { level: 'sunset', sunsetOn: '2026-11-22', replacementNo: 3 }),
          item(3, PG),
        ]),
      ),
    ).toEqual([['sunset-date', [1, 2], true]])
  })

  it('기반 항목 중복 재정의는 override-overlap', () => {
    const own = [item(4, JAVA, { minVersion: '17' }), item(5, JAVA, { maxVersion: '11' })]
    expect(types(input(own, { baseItems: [item(1, JAVA)] }))).toEqual([['override-overlap', [4, 5], true]])
  })

  it('퇴출 예정·금지에 대체 항목이 없으면 경고만 한다', () => {
    expect(types(input([item(1, ORACLE, { level: 'prohibited' })]))).toEqual([
      ['missing-replacement', [1], false],
    ])
  })
})
