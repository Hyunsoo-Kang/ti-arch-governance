import { describe, expect, it } from 'vitest'
import { resolveClientIp } from './client-ip.js'

const secret = 's'.repeat(16)

describe('resolveClientIp', () => {
  it('프록시 비밀값이 맞으면 전달된 주소를 쓴다', () => {
    expect(
      resolveClientIp({
        headerSecret: secret,
        headerClientIp: '10.0.0.7',
        socketIp: '1.1.1.1',
        expectedSecret: secret,
      }),
    ).toBe('10.0.0.7')
  })

  it('비밀값이 없거나 틀리면 연결 주소를 쓴다', () => {
    expect(
      resolveClientIp({
        headerSecret: 'wrong',
        headerClientIp: '10.0.0.7',
        socketIp: '::ffff:1.1.1.1',
        expectedSecret: secret,
      }),
    ).toBe('1.1.1.1')
    expect(
      resolveClientIp({
        headerSecret: undefined,
        headerClientIp: '10.0.0.7',
        socketIp: '1.1.1.1',
        expectedSecret: secret,
      }),
    ).toBe('1.1.1.1')
  })
})
