import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkDecisionLock } from './decision-lock.js'
import { body } from './test-body.js'

describe('개정에서 결정 고정 (004 FR-014, research D13)', () => {
  const approved = body()

  it('결정 대안 번호나 그 대안 이름을 바꾸면 거부한다', () => {
    expect(() => checkDecisionLock(approved, body({ decision: { optionNo: 1, rationale: '' } }))).toThrow(
      DomainError,
    )
    const renamed = body()
    renamed.options = renamed.options.map((o) => (o.no === 2 ? { ...o, name: '다른 이름' } : o))
    expect(() => checkDecisionLock(approved, renamed)).toThrow(DomainError)
    expect(() => checkDecisionLock(approved, body({ decision: null }))).toThrow(DomainError)
  })

  it('이유·다른 대안·배경을 고치는 것은 허용하고, 첫 버전(승인본 없음)은 제한하지 않는다', () => {
    const edited = body({ context: '보충', decision: { optionNo: 2, rationale: '보충한 이유' } })
    edited.options = edited.options.map((o) =>
      o.no === 1 ? { ...o, name: 'RDBMS(관계형)', cons: ['확장 한계'] } : o,
    )
    expect(() => checkDecisionLock(approved, edited)).not.toThrow()
    expect(() => checkDecisionLock(null, body({ decision: { optionNo: 1, rationale: '' } }))).not.toThrow()
  })
})
