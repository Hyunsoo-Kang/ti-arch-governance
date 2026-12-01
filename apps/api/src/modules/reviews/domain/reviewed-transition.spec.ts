import { describe, expect, it } from 'vitest'
import { checkReviewedTransition } from './reviewed-transition.js'

describe('검토 전이 규칙 (ADR-0020, 006 C10)', () => {
  it('결재 중 버전은 예외 승인(waived)으로 확정할 수 있다', () => {
    expect(() => checkReviewedTransition('in_review', 'waived', true, '평가')).not.toThrow()
    expect(() => checkReviewedTransition('in_review', 'approved', true, '평가')).not.toThrow()
  })

  it('초안·반려에서 바로 예외 승인으로 갈 수 없다', () => {
    expect(() => checkReviewedTransition('draft', 'waived', true, '평가')).toThrow()
    expect(() => checkReviewedTransition('rejected', 'waived', true, '평가')).toThrow()
  })

  it('영역 화면 밖의 직접 전이는 거부한다', () => {
    expect(() => checkReviewedTransition('in_review', 'waived', false, '평가')).toThrow()
  })
})
