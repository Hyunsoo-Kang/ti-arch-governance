import { describe, expect, it } from 'vitest'
import { isSessionValid, newSessionTimes, sessionPolicy, shouldTouch } from './session.js'

const t0 = new Date('2026-11-19T00:00:00Z')
const at = (ms: number) => new Date(t0.getTime() + ms)
const MIN = 60_000
const HOUR = 60 * MIN

describe('세션 규칙 (FR-003)', () => {
  describe('MVP 정책: 7일', () => {
    const policy = sessionPolicy(168, 168)
    const fresh = { ...newSessionTimes(policy, t0), revokedAt: null }

    it('7일 동안 유지되고 7일이 지나면 만료된다', () => {
      expect(isSessionValid(policy, fresh, at(6 * 24 * HOUR))).toBe(true)
      expect(
        isSessionValid(policy, { ...fresh, lastSeenAt: at(7 * 24 * HOUR - MIN) }, at(7 * 24 * HOUR)),
      ).toBe(false)
    })
  })

  describe('운영 전환 정책: 2시간 무활동, 최대 12시간', () => {
    const policy = sessionPolicy(2, 12)
    const fresh = { ...newSessionTimes(policy, t0), revokedAt: null }

    it('발급 직후 유효하고 12시간 뒤 절대 만료된다', () => {
      expect(fresh.expiresAt.getTime() - t0.getTime()).toBe(12 * HOUR)
      expect(isSessionValid(policy, fresh, at(MIN))).toBe(true)
      expect(isSessionValid(policy, { ...fresh, lastSeenAt: at(12 * HOUR - MIN) }, at(12 * HOUR))).toBe(false)
    })

    it('2시간 동안 활동이 없으면 만료된다', () => {
      expect(isSessionValid(policy, fresh, at(2 * HOUR - 1))).toBe(true)
      expect(isSessionValid(policy, fresh, at(2 * HOUR))).toBe(false)
    })

    it('폐기된 세션은 거부한다', () => {
      expect(isSessionValid(policy, { ...fresh, revokedAt: at(1) }, at(2))).toBe(false)
    })

    it('활동 시각은 1분 단위로만 갱신하고, 자동 요청은 활동으로 치지 않는다', () => {
      expect(shouldTouch(fresh, at(30_000), false)).toBe(false)
      expect(shouldTouch(fresh, at(MIN), false)).toBe(true)
      expect(shouldTouch(fresh, at(10 * MIN), true)).toBe(false)
    })
  })
})
