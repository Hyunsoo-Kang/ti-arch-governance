import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkClearComment } from './needs-review.js'

describe('checkClearComment', () => {
  it('앞뒤 공백을 빼고 10자 이상이면 다듬은 의견을 돌려준다', () => {
    expect(checkClearComment('  기준선 갱신을 확인했습니다  ', 'reason')).toBe('기준선 갱신을 확인했습니다')
  })

  it('10자 미만이면 계약 필드 이름으로 검증 오류를 낸다', () => {
    try {
      checkClearComment('  짧음  ', 'comment')
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError)
      expect((error as DomainError).details.errors?.[0]?.field).toBe('comment')
    }
  })
})
