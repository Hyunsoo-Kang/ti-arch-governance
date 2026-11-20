import { describe, expect, it } from 'vitest'
import { PiiCipher } from './pii-cipher.js'

describe('PiiCipher', () => {
  const cipher = new PiiCipher('k'.repeat(32))

  it('암호화한 값을 복호화하면 원래 값이 되고, 같은 값도 매번 다른 암호문이 된다', () => {
    const a = cipher.encrypt('+821012345678')
    const b = cipher.encrypt('+821012345678')
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false)
    expect(Buffer.from(a).toString('utf8')).not.toContain('1012345678')
    expect(cipher.decrypt(a)).toBe('+821012345678')
  })

  it('다른 키나 변조된 암호문은 복호화에 실패한다', () => {
    const sealed = cipher.encrypt('+821012345678')
    expect(() => new PiiCipher('x'.repeat(32)).decrypt(sealed)).toThrow()
    const tampered = new Uint8Array(sealed)
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 1
    expect(() => cipher.decrypt(tampered)).toThrow()
  })
})
