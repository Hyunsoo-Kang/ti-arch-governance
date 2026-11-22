import { describe, expect, it } from 'vitest'
import { buildRadar, type RadarSource } from './radar.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

const MERGED_PG = '00000000-0000-4000-8000-0000000000ff'
const resolve = (id: string) => (id === MERGED_PG ? PG : id)
const today = '2026-11-22'

const common: RadarSource = {
  code: 'BSL-TA-0001',
  versionNo: 3,
  name: '공통',
  scope: ['COMMON'],
  needsReview: false,
  baseCode: null,
  items: [
    item(1, ORACLE, { level: 'allowed' }),
    item(2, PG),
    item(3, JAVA, { level: 'sunset', sunsetOn: '2026-01-01' }),
  ],
}
const fin: RadarSource = {
  code: 'BSL-TA-0002',
  versionNo: 1,
  name: '금융',
  scope: ['FIN'],
  needsReview: false,
  baseCode: 'BSL-TA-0001',
  items: [item(1, ORACLE, { level: 'prohibited' }), item(2, MERGED_PG, { minVersion: '14' })],
}
const air: RadarSource = {
  code: 'BSL-TA-0003',
  versionNo: 1,
  name: '항공',
  scope: ['AIR'],
  needsReview: false,
  baseCode: null,
  items: [item(1, ORACLE, { level: 'assess' })],
}

const summary = (division: 'FIN' | 'AIR' | null) =>
  buildRadar([common, fin, air], { division, resolve, today })
    .map((e) => [
      e.source.code,
      e.technologyId === ORACLE ? 'oracle' : e.technologyId === PG ? 'pg' : 'java',
      e.level,
      e.conflict,
    ])
    .sort()

describe('기술 기준표 (FR-024~FR-026a)', () => {
  it('부문을 고르면 그 부문이 재정의한 기반 항목은 빠지고 재정의 값만 남는다', () => {
    expect(summary('FIN')).toEqual(
      [
        ['BSL-TA-0001', 'java', 'sunset', false],
        ['BSL-TA-0002', 'oracle', 'prohibited', false],
        ['BSL-TA-0002', 'pg', 'standard', false],
      ].sort(),
    )
    const oracle = buildRadar([common, fin], { division: 'FIN', resolve, today }).find(
      (e) => e.technologyId === ORACLE,
    )
    expect(oracle?.overrides).toEqual({ level: 'allowed', citation: 'BSL-TA-0001@v3 #1' })
  })

  it('상속 관계 없이 범위가 겹치는 기준선끼리 수준이 다르면 충돌이다', () => {
    const rows = buildRadar([common, fin, air], { division: 'AIR', resolve, today })
    const oracles = rows.filter((e) => e.technologyId === ORACLE)
    expect(oracles.map((e) => [e.source.code, e.level, e.conflict])).toEqual([
      ['BSL-TA-0001', 'allowed', true],
      ['BSL-TA-0003', 'assess', true],
    ])
    expect(oracles[0]?.conflictWith).toEqual(['BSL-TA-0003@v1 #1'])
  })

  it('전체 보기에서는 기반·재정의가 모두 보이고, 범위가 겹치지 않는 부문끼리는 충돌이 아니다', () => {
    const rows = buildRadar([common, fin, air], { division: null, resolve, today })
    expect(
      rows
        .filter((e) => e.technologyId === ORACLE)
        .map((e) => [e.source.code, e.conflict])
        .sort(),
    ).toEqual(
      [
        ['BSL-TA-0001', true],
        ['BSL-TA-0002', false],
        ['BSL-TA-0003', true],
      ].sort(),
    )
  })

  it('퇴출 기한이 지났는지 표시하고 병합된 기술을 같은 기술로 묶는다', () => {
    const rows = buildRadar([common, fin], { division: 'FIN', resolve, today })
    expect(rows.find((e) => e.technologyId === JAVA)?.sunsetPassed).toBe(true)
    expect(rows.filter((e) => e.technologyId === PG)).toHaveLength(1)
  })
})
