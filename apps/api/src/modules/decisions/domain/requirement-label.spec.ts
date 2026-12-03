import { describe, expect, it } from 'vitest'
import { requirementLabel } from './requirement-label.js'

describe('requirementLabel', () => {
  it('영역과 부문 이름을 잇는다', () => {
    expect(requirementLabel('TA', ['FIN'])).toBe('TA · 금융 아키텍트')
    expect(requirementLabel('DA', ['COMMON', 'MOB'])).toBe('DA · 전사 공통·모빌리티 아키텍트')
  })
})
