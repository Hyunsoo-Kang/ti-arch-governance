import { describe, expect, it } from 'vitest'
import { checkReason } from './reason.js'

describe('checkReason', () => {
  it('앞뒤 공백을 지우고 10~2000자만 받는다', () => {
    expect(checkReason('  열 글자 이상의 사유  ', '사유')).toBe('열 글자 이상의 사유')
    expect(() => checkReason('짧음', '사유')).toThrow('사유')
    expect(() => checkReason('가'.repeat(2001), '사유')).toThrow()
  })
})
