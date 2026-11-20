import { describe, expect, it } from 'vitest'
import { auditDiff } from './audit-diff'

describe('auditDiff', () => {
  it('전/후 키를 합쳐 바뀐 것을 표시한다', () => {
    expect(auditDiff({ status: 'active', roles: ['a'] }, { status: 'inactive', roles: ['a'] })).toEqual([
      { key: 'status', before: 'active', after: 'inactive', changed: true },
      { key: 'roles', before: '["a"]', after: '["a"]', changed: false },
    ])
  })
  it('한쪽만 있으면 다른 쪽은 비운다', () => {
    expect(auditDiff(null, { reason: '정리' })).toEqual([
      { key: 'reason', before: null, after: '정리', changed: true },
    ])
    expect(auditDiff(null, null)).toEqual([])
  })
})
