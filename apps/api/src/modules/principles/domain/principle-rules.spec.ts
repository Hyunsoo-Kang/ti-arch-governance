import { describe, expect, it } from 'vitest'
import { checkPrincipleTransition } from './principle-rules.js'

describe('원칙 상태 전이 (FR-008) — 원칙 고유 규칙', () => {
  it('원칙 화면을 거치지 않은 직접 전이·폐기는 막는다', () => {
    expect(() => checkPrincipleTransition('in_review', false)).toThrow('원칙 화면에서만')
    expect(() => checkPrincipleTransition('deprecated', false)).toThrow('원칙 화면에서만')
    expect(() => checkPrincipleTransition('deprecated', true)).not.toThrow()
  })

  it('예외 승인으로 가는 전이는 막는다', () => {
    expect(() => checkPrincipleTransition('waived', true)).toThrow('예외 승인')
    expect(() => checkPrincipleTransition('approved', true)).not.toThrow()
  })
})
