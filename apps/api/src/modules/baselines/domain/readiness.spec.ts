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

describe('관계 경고 (FR-035)', () => {
  const BOOT = '00000000-0000-4000-8000-000000000004'
  const names: Record<string, string> = { [BOOT]: 'Spring Boot', [JAVA]: 'Java' }
  const relations = [
    { fromId: BOOT, toId: JAVA, kind: 'runs_on' as const, versionNote: '3.x는 Java 17 이상' },
  ]
  const withRelations = (items: BaselineItem[], extra: Partial<ReadinessInput> = {}) =>
    readiness(input(items, { relations, nameOf: (id) => names[id] ?? id, ...extra })).filter(
      (p) => p.type === 'relation-conflict',
    )

  it('쓰는 기술의 동작 기반 항목이 모두 금지·퇴출 예정이면 막지 않는 경고를 낸다', () => {
    const problems = withRelations([
      item(1, BOOT),
      item(2, JAVA, { level: 'prohibited', maxVersion: '8' }),
      item(3, JAVA, { level: 'sunset', minVersion: '11', maxVersion: '11', sunsetOn: '2027-01-01' }),
    ])
    expect(problems).toHaveLength(1)
    expect(problems[0]).toMatchObject({ blocking: false, itemNos: [1, 2, 3] })
    expect(problems[0]?.message).toContain('Spring Boot의 동작 기반 Java (조건: 3.x는 Java 17 이상)')
  })

  it('대상에 쓸 수 있는 항목이 하나라도 있거나, 대상이 없거나, 쓰는 기술이 금지면 경고하지 않는다', () => {
    expect(
      withRelations([
        item(1, BOOT),
        item(2, JAVA, { level: 'prohibited', maxVersion: '8' }),
        item(3, JAVA, { minVersion: '17' }),
      ]),
    ).toEqual([])
    expect(withRelations([item(1, BOOT)])).toEqual([])
    expect(
      withRelations([item(1, BOOT, { level: 'prohibited' }), item(2, JAVA, { level: 'prohibited' })]),
    ).toEqual([])
  })

  it('기반에서 상속한 대상도 본다(상속 항목 번호는 빼고 자기 항목만 표시)', () => {
    const problems = withRelations([item(5, BOOT)], {
      baseItems: [item(1, JAVA, { level: 'prohibited' })],
    })
    expect(problems[0]?.itemNos).toEqual([5])
  })
})
