import { describe, expect, it } from 'vitest'
import { isSessionValid, newSessionTimes, SESSION_ABSOLUTE_MS, SESSION_IDLE_MS, shouldTouch } from './session'

const t0 = new Date('2026-11-19T00:00:00Z')
const at = (ms: number) => new Date(t0.getTime() + ms)
const MIN = 60_000

describe('세션 규칙 (FR-003)', () => {
  const fresh = { ...newSessionTimes(t0), revokedAt: null }

  it('발급 직후 유효하고 12시간 뒤 절대 만료된다', () => {
    expect(fresh.expiresAt.getTime() - t0.getTime()).toBe(SESSION_ABSOLUTE_MS)
    expect(isSessionValid(fresh, at(MIN))).toBe(true)
    expect(
      isSessionValid({ ...fresh, lastSeenAt: at(SESSION_ABSOLUTE_MS - MIN) }, at(SESSION_ABSOLUTE_MS)),
    ).toBe(false)
  })

  it('2시간 동안 활동이 없으면 만료된다', () => {
    expect(isSessionValid(fresh, at(SESSION_IDLE_MS - 1))).toBe(true)
    expect(isSessionValid(fresh, at(SESSION_IDLE_MS))).toBe(false)
  })

  it('폐기된 세션은 거부한다', () => {
    expect(isSessionValid({ ...fresh, revokedAt: at(1) }, at(2))).toBe(false)
  })

  it('활동 시각은 1분 단위로만 갱신한다', () => {
    expect(shouldTouch(fresh, at(30_000), false)).toBe(false)
    expect(shouldTouch(fresh, at(MIN), false)).toBe(true)
  })

  it('자동 요청은 활동으로 치지 않는다', () => {
    expect(shouldTouch(fresh, at(10 * MIN), true)).toBe(false)
  })
})
