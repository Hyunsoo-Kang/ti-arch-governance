import { describe, expect, it } from 'vitest'
import { HmacCodeHasherCore } from './hmac-code-hasher.js'

describe('HmacCodeHasher (FR-002b)', () => {
  const hasher = new HmacCodeHasherCore('p'.repeat(32))

  it('6자리 숫자 코드를 만든다', () => {
    for (let i = 0; i < 50; i += 1) expect(hasher.generateCode()).toMatch(/^\d{6}$/)
  })
  it('원문 대신 키 기반 해시를 비교한다', () => {
    const stored = hasher.hashCode('012345')
    expect(Buffer.from(stored).toString('utf8')).not.toContain('012345')
    expect(hasher.matches('012345', stored)).toBe(true)
    expect(hasher.matches('012346', stored)).toBe(false)
  })
  it('pepper가 다르면 같은 코드도 다른 해시가 된다', () => {
    const other = new HmacCodeHasherCore('q'.repeat(32))
    expect(other.matches('012345', hasher.hashCode('012345'))).toBe(false)
  })
})
