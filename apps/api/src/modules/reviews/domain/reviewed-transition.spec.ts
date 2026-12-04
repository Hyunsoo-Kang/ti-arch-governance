import { describe, expect, it } from 'vitest'
import { checkReviewedTransition } from './reviewed-transition.js'

describe('검토 전이 규칙 (ADR-0020)', () => {
  it('영역 화면 밖의 직접 전이는 거부한다', () => {
    expect(() => checkReviewedTransition(false, '평가')).toThrow('평가 화면에서만')
    expect(() => checkReviewedTransition(true, '평가')).not.toThrow()
  })
})
