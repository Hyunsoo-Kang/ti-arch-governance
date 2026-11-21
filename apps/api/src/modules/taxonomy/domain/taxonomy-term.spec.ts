import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ensureSelectable, normalizeLabel, validateTermCode } from './taxonomy-term.js'

const code = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : 'other'
  }
}

describe('분류 값', () => {
  it('코드는 소문자로 시작하는 2~40자다', () => {
    expect(validateTermCode('cloud')).toBe('cloud')
    expect(validateTermCode('api-gateway2')).toBe('api-gateway2')
    for (const bad of ['Cloud', '1cloud', 'c', 'cloud_native', 'a'.repeat(41), '클라우드'])
      expect(code(() => validateTermCode(bad))).toBe('validation')
  })

  it('이름은 공백을 정리하고 1~50자다', () => {
    expect(normalizeLabel('  메시징   이벤트 ')).toBe('메시징 이벤트')
    expect(code(() => normalizeLabel('  '))).toBe('validation')
    expect(code(() => normalizeLabel('가'.repeat(51)))).toBe('validation')
  })

  it('사용 중지된 분류는 새로 지정할 수 없지만 이미 지정된 것은 유지한다', () => {
    const terms = [
      { id: 'on', active: true },
      { id: 'off', active: false },
    ]
    expect(code(() => ensureSelectable(terms, ['on'], []))).toBeNull()
    expect(code(() => ensureSelectable(terms, ['off'], []))).toBe('validation')
    expect(code(() => ensureSelectable(terms, ['on', 'off'], ['off']))).toBeNull()
    expect(code(() => ensureSelectable(terms, ['missing'], []))).toBe('validation')
  })
})
