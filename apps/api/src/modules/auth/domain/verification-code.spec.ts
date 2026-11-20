import { describe, expect, it } from 'vitest'
import {
  CODE_TTL_MS,
  checkSendLimits,
  EMERGENCY_TTL_MS,
  emergencyReset,
  isUsable,
  MAX_ATTEMPTS,
  newCodeExpiry,
  type CodeState,
} from './verification-code.js'

const t0 = new Date('2026-11-19T00:00:00Z')
const at = (ms: number) => new Date(t0.getTime() + ms)
const MIN = 60_000

const fresh = (): CodeState => ({
  expiresAt: newCodeExpiry(t0),
  attempts: 0,
  consumedAt: null,
  invalidatedAt: null,
})

describe('인증 코드 규칙 (FR-002a)', () => {
  it('10분간 유효하다', () => {
    expect(newCodeExpiry(t0).getTime() - t0.getTime()).toBe(CODE_TTL_MS)
    expect(isUsable(fresh(), at(CODE_TTL_MS - 1))).toBe(true)
    expect(isUsable(fresh(), at(CODE_TTL_MS))).toBe(false)
  })
  it('한 번 쓰면 다시 쓸 수 없다', () => {
    expect(isUsable({ ...fresh(), consumedAt: at(1) }, at(2))).toBe(false)
  })
  it('5회 틀리면 무효가 된다', () => {
    expect(isUsable({ ...fresh(), attempts: MAX_ATTEMPTS - 1 }, at(1))).toBe(true)
    expect(isUsable({ ...fresh(), attempts: MAX_ATTEMPTS }, at(1))).toBe(false)
  })
  it('같은 브라우저에서 다시 요청해 무효가 된 코드는 쓸 수 없다', () => {
    expect(isUsable({ ...fresh(), invalidatedAt: at(1) }, at(2))).toBe(false)
  })
})

describe('발송 제한 (FR-002a)', () => {
  const none = {
    emailLastMinute: 0,
    emailLastHour: 0,
    ipLastHour: 0,
    oldestEmailInHour: null,
    oldestIpInHour: null,
  }

  it('제한 안이면 허용한다', () => {
    expect(checkSendLimits({ ...none, emailLastHour: 4, ipLastHour: 19 }, t0)).toEqual({ ok: true })
  })
  it('같은 이메일은 1분에 1회', () => {
    expect(checkSendLimits({ ...none, emailLastMinute: 1, emailLastHour: 1 }, t0)).toEqual({
      ok: false,
      retryAfterSeconds: 60,
    })
  })
  it('같은 이메일은 1시간에 5회', () => {
    const result = checkSendLimits({ ...none, emailLastHour: 5, oldestEmailInHour: at(-50 * MIN) }, t0)
    expect(result).toEqual({ ok: false, retryAfterSeconds: 600 })
  })
  it('같은 접속 주소는 1시간에 20회', () => {
    const result = checkSendLimits({ ...none, ipLastHour: 20, oldestIpInHour: at(-59 * MIN) }, t0)
    expect(result).toEqual({ ok: false, retryAfterSeconds: 60 })
  })
})

describe('비상 코드 (FR-002e)', () => {
  it('시도 횟수를 초기화하고 30분으로 연장한다', () => {
    expect(emergencyReset(at(5 * MIN))).toEqual({ attempts: 0, expiresAt: at(5 * MIN + EMERGENCY_TTL_MS) })
  })
})
