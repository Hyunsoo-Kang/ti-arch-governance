import { describe, expect, it } from 'vitest'
import { assertCronAuthorized } from './cron-auth.js'

const SECRET = 'cron-secret-0123456789'

describe('assertCronAuthorized', () => {
  it('Bearer 비밀값이 같으면 통과한다', () => {
    expect(() => assertCronAuthorized(`Bearer ${SECRET}`, SECRET)).not.toThrow()
  })

  it('비밀값이 없거나 다르면 거부한다', () => {
    expect(() => assertCronAuthorized(`Bearer ${SECRET}`, undefined)).toThrow('cron 인증 실패')
    expect(() => assertCronAuthorized(undefined, SECRET)).toThrow('cron 인증 실패')
    expect(() => assertCronAuthorized(`Bearer ${SECRET}x`, SECRET)).toThrow('cron 인증 실패')
    expect(() => assertCronAuthorized(SECRET, SECRET)).toThrow('cron 인증 실패')
  })
})
