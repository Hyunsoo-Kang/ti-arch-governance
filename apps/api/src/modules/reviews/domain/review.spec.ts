import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  checkDecider,
  checkReason,
  checkRemovable,
  missingCoverage,
  outcomeOf,
  type ReviewerState,
} from './review.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}
const r = (userId: string, decision: ReviewerState['decision'], removed = false): ReviewerState => ({
  userId,
  decision,
  removed,
})

describe('지정 검토자 전원 승인 (FR-009·FR-009a)', () => {
  it('남은 검토자가 모두 승인해야 승인이고 한 명이라도 반려하면 반려다', () => {
    expect(outcomeOf([r('b', 'approved'), r('c', 'pending')])).toBe('pending')
    expect(outcomeOf([r('b', 'approved'), r('c', 'approved')])).toBe('approved')
    expect(outcomeOf([r('b', 'approved'), r('c', 'rejected')])).toBe('rejected')
  })

  it('자격을 잃어 빠진 검토자는 계산에서 제외하고 남은 사람이 없으면 승인되지 않는다', () => {
    expect(outcomeOf([r('b', 'approved'), r('c', 'pending', true)])).toBe('approved')
    expect(outcomeOf([r('c', 'pending', true)])).toBe('pending')
    expect(outcomeOf([])).toBe('pending')
  })

  it('이미 승인한 검토자는 뺄 수 없다', () => {
    expect(codeOf(() => checkRemovable(r('b', 'pending')))).toBeNull()
    expect(codeOf(() => checkRemovable(r('b', 'approved')))).toBe('conflict')
  })

  it('각 범위 부문마다 그 부문의 해당 영역 아키텍트가 검토자로 있어야 한다', () => {
    const divisions = new Map([
      ['b', ['FIN', 'AIR']],
      ['c', ['AIR']],
    ] as const)
    expect(missingCoverage(['FIN', 'AIR'], [r('b', 'pending')], divisions)).toEqual([])
    expect(missingCoverage(['FIN', 'AIR'], [r('c', 'pending')], divisions)).toEqual(['FIN'])
    expect(missingCoverage(['FIN'], [r('b', 'pending', true)], divisions)).toEqual(['FIN'])
    expect(missingCoverage(['COMMON'], [r('b', 'pending')], new Map([['b', ['COMMON']]]))).toEqual([])
  })

  it('반려·폐기 사유는 공백을 뺀 10자 이상이다', () => {
    expect(codeOf(() => checkReason('짧은 사유'))).toBe('validation')
    expect(codeOf(() => checkReason('          '))).toBe('validation')
    expect(checkReason('  근거 문단에 출처가 필요합니다  ')).toBe('근거 문단에 출처가 필요합니다')
  })

  it('그 버전의 작성자·편집자는 결정할 수 없다(자기 승인 금지)', () => {
    expect(codeOf(() => checkDecider('kim', 'kim', ['kim']))).toBe('forbidden')
    expect(codeOf(() => checkDecider('lee', 'kim', ['kim', 'lee']))).toBe('forbidden')
    expect(codeOf(() => checkDecider('park', 'kim', ['kim', 'lee']))).toBeNull()
  })
})
