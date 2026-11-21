import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  emptyBody,
  parseBody,
  plainTextOf,
  requireComplete,
  scopeDivisions,
  scopeFrom,
  summaryOf,
} from './principle-body.js'

const errorsOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? (error.details.errors ?? []).map((e) => e.field) : String(error)
  }
}

const body = {
  statement: '새 시스템은 관리형 서비스를 먼저 검토한다.',
  rationale: '운영 부담을 줄인다.',
  implications: '- 예외는 ADR로 남긴다',
  scope: { kind: 'divisions', codes: ['FIN', 'AIR'] },
}

describe('원칙 본문 principle@1 (data-model.md)', () => {
  it('네 항목과 범위를 받는다', () => {
    expect(parseBody(body)).toEqual({ ...body, scope: { kind: 'divisions', codes: ['AIR', 'FIN'] } })
    expect(parseBody({ ...body, scope: { kind: 'common' } }).scope).toEqual({ kind: 'common' })
  })

  it('항목은 각 10,000자 이하이고 범위는 비지 않으며 전사 공통을 섞지 않는다', () => {
    expect(errorsOf(() => parseBody({ ...body, rationale: '가'.repeat(10001) }))).toEqual(['rationale'])
    expect(errorsOf(() => parseBody({ ...body, scope: { kind: 'divisions', codes: [] } }))).toEqual(['scope'])
    expect(errorsOf(() => parseBody({ ...body, scope: { kind: 'divisions', codes: ['COMMON'] } }))).toEqual([
      'scope',
    ])
    expect(errorsOf(() => parseBody({ ...body, extra: 1 }))).toEqual(['body'])
  })

  it('임시 저장은 빈 항목을 허용하고 검토 요청은 이름·네 항목을 모두 요구한다', () => {
    const draft = parseBody({ ...emptyBody({ kind: 'common' }), statement: '서술만' })
    expect(errorsOf(() => requireComplete('  ', draft))).toEqual(['name', 'rationale', 'implications'])
    expect(errorsOf(() => requireComplete('이름', parseBody(body)))).toBeNull()
  })

  it('이름은 120자 이하다', () => {
    expect(errorsOf(() => requireComplete('가'.repeat(121), parseBody(body)))).toEqual(['name'])
  })

  it('요약은 서술 첫 문단의 평문이며 1000자로 자른다', () => {
    expect(summaryOf('## 제목\n\n**관리형** 서비스를 [먼저](https://x.y) 쓴다.\n\n둘째 문단')).toBe('제목')
    expect(summaryOf('**관리형** 서비스를 [먼저](https://x.y) 쓴다.\n\n둘째 문단')).toBe(
      '관리형 서비스를 먼저 쓴다.',
    )
    expect(summaryOf('가'.repeat(1200))).toHaveLength(1000)
  })

  it('평문 추출은 세 항목의 마크다운 기호를 뺀다', () => {
    expect(plainTextOf(parseBody(body))).toBe(
      '새 시스템은 관리형 서비스를 먼저 검토한다. 운영 부담을 줄인다. 예외는 ADR로 남긴다',
    )
  })

  it('범위와 부문 목록을 오간다', () => {
    expect(scopeDivisions({ kind: 'common' })).toEqual(['COMMON'])
    expect(scopeDivisions({ kind: 'divisions', codes: ['FIN'] })).toEqual(['FIN'])
    expect(scopeFrom(['COMMON'])).toEqual({ kind: 'common' })
    expect(scopeFrom(['FIN', 'AIR'])).toEqual({ kind: 'divisions', codes: ['AIR', 'FIN'] })
  })
})
