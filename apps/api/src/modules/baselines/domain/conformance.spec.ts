import { describe, expect, it } from 'vitest'
import { type ConformanceSource, conformanceConflicts } from './conformance.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

const common: ConformanceSource = {
  code: 'BSL-TA-0001',
  versionNo: 2,
  name: '공통',
  scope: ['COMMON'],
  needsReview: false,
  baseCode: null,
  area: 'TA',
  items: [
    item(1, ORACLE, { level: 'allowed' }),
    item(2, JAVA, { level: 'prohibited', maxVersion: '8' }),
    item(3, PG, { level: 'sunset', sunsetOn: '2026-01-01' }),
  ],
}
const fin: ConformanceSource = {
  code: 'BSL-TA-0002',
  versionNo: 1,
  name: '금융',
  scope: ['FIN'],
  needsReview: false,
  baseCode: 'BSL-TA-0001',
  area: 'TA',
  items: [item(1, ORACLE, { level: 'prohibited' })],
}
const air: ConformanceSource = { ...fin, code: 'BSL-DA-0003', scope: ['AIR'], baseCode: null, area: 'DA' }

const run = (divisions: ('COMMON' | 'FIN' | 'AIR')[], technologyIds: string[], today = '2026-11-23') =>
  conformanceConflicts([common, fin, air], { divisions, technologyIds, resolve: (id) => id, today })

describe('기준선 대비 (004 FR-008, research D8)', () => {
  it('부문을 고르면 전사 공통과 그 부문 기준선을 보고, 부문 재정의 값만 본다', () => {
    expect(run(['FIN'], [ORACLE]).map((c) => c.citation)).toEqual(['BSL-TA-0002@v1 #1'])
    expect(run(['COMMON'], [ORACLE])).toEqual([])
  })

  it('금지와 기한 지난 퇴출 예정만 어긋남이다(기한 전 퇴출 예정·허용은 아님)', () => {
    expect(run(['COMMON'], [JAVA, PG]).map((c) => [c.citation, c.level])).toEqual([
      ['BSL-TA-0001@v2 #2', 'prohibited'],
      ['BSL-TA-0001@v2 #3', 'sunset'],
    ])
    expect(run(['COMMON'], [PG], '2025-12-31')).toEqual([])
  })

  it('적용 범위가 여러 부문이면 부문마다 따로 판정하고, 영역은 구분하지 않는다', () => {
    const conflicts = run(['FIN', 'AIR'], [ORACLE])
    expect(conflicts.map((c) => [c.division, c.citation, c.baseline.area])).toEqual([
      ['FIN', 'BSL-TA-0002@v1 #1', 'TA'],
      ['AIR', 'BSL-DA-0003@v1 #1', 'DA'],
    ])
  })

  it('고른 기술이 없으면 빈 결과다', () => {
    expect(run(['FIN'], [])).toEqual([])
  })
})
