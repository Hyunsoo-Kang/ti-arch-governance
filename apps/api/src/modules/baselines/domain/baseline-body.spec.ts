import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  checkItemShape,
  checkReplacements,
  coversScope,
  parseBody,
  plainTextOf,
  summaryOf,
} from './baseline-body.js'
import { item, JAVA, ORACLE, PG } from './test-items.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('기준선 본문 (data-model baseline@1)', () => {
  it('개요·범위·항목 구조를 읽고 부문 범위는 정렬·중복 제거한다', () => {
    const body = parseBody({
      overview: '',
      scope: { kind: 'divisions', codes: ['FIN', 'AIR', 'FIN'] },
      items: [item(1, PG)],
    })
    expect(body.scope).toEqual({ kind: 'divisions', codes: ['AIR', 'FIN'] })
    expect(
      codeOf(() => parseBody({ overview: 'x'.repeat(10_001), scope: { kind: 'common' }, items: [] })),
    ).toBe('validation')
    expect(
      codeOf(() => parseBody({ overview: '', scope: { kind: 'divisions', codes: ['COMMON'] }, items: [] })),
    ).toBe('validation')
    expect(
      codeOf(() =>
        parseBody({
          overview: '',
          scope: { kind: 'common' },
          items: Array.from({ length: 201 }, (_, i) => item(i + 1, PG)),
        }),
      ),
    ).toBe('validation')
    expect(
      codeOf(() =>
        parseBody({ overview: '', scope: { kind: 'common' }, items: [{ ...item(1, PG), level: 'banned' }] }),
      ),
    ).toBe('validation')
  })

  it('항목 형식: 범위 역전·비퇴출 항목의 기한·긴 설명을 거부하고 버전을 정리한다 (Item.sunsetOn·Item.description)', () => {
    expect(checkItemShape(item(1, JAVA, { minVersion: '17.x' }), 0).minVersion).toBe('17')
    expect(codeOf(() => checkItemShape(item(1, JAVA, { minVersion: '21', maxVersion: '17' }), 0))).toBe(
      'validation',
    )
    expect(codeOf(() => checkItemShape(item(1, JAVA, { sunsetOn: '2027-01-01' }), 0))).toBe('validation')
    expect(
      codeOf(() => checkItemShape(item(1, JAVA, { level: 'sunset', sunsetOn: '2027-01-01' }), 0)),
    ).toBeNull()
    expect(codeOf(() => checkItemShape(item(1, JAVA, { description: 'x'.repeat(2001) }), 0))).toBe(
      'validation',
    )
  })

  it('대체 항목은 같은 버전의 표준·허용·검토 중 항목만 (Item.replacementNo)', () => {
    const ok = [item(1, ORACLE, { level: 'prohibited', replacementNo: 2 }), item(2, PG)]
    expect(codeOf(() => checkReplacements(ok))).toBeNull()
    expect(
      codeOf(() => checkReplacements([item(1, ORACLE, { level: 'prohibited', replacementNo: 9 })])),
    ).toBe('validation')
    expect(codeOf(() => checkReplacements([item(1, ORACLE, { replacementNo: 1 })]))).toBe('validation')
    expect(
      codeOf(() =>
        checkReplacements([item(1, ORACLE, { replacementNo: 2 }), item(2, PG, { level: 'sunset' })]),
      ),
    ).toBe('validation')
  })

  it('근거 원칙 범위가 기준선 범위를 덮는지 판정한다 (FR-008)', () => {
    expect(coversScope(['COMMON'], ['FIN'])).toBe(true)
    expect(coversScope(['FIN', 'AIR'], ['FIN'])).toBe(true)
    expect(coversScope(['AIR'], ['FIN'])).toBe(false)
    expect(coversScope(['FIN'], ['COMMON'])).toBe(false)
  })

  it('요약은 개요 첫 문단, 평문은 개요와 기술 이름·별칭이다', () => {
    expect(summaryOf('**관리형** 서비스 우선\n\n둘째 문단')).toBe('관리형 서비스 우선')
    const body = parseBody({ overview: '# 개요', scope: { kind: 'common' }, items: [item(1, PG)] })
    expect(plainTextOf(body, () => ['PostgreSQL', 'Postgres'])).toBe('개요 PostgreSQL Postgres')
  })
})
