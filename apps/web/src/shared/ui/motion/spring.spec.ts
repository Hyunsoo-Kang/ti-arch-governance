import { describe, expect, it } from 'vitest'
import { Spring } from './spring'

describe('Spring', () => {
  it('목표에 수렴하고 작은 감쇠에서는 넘쳤다 돌아온다', () => {
    const s = new Spring(0, 300, 18).to(1)
    let peak = 0
    for (let i = 0; i < 400; i += 1) {
      s.step(1 / 240)
      peak = Math.max(peak, s.x)
    }
    expect(peak).toBeGreaterThan(1)
    expect(Math.abs(s.x - 1)).toBeLessThan(0.01)
  })
  it('snap은 속도를 없애고 즉시 정지 상태가 된다', () => {
    const s = new Spring(0).to(5)
    s.step(0.01)
    s.snap(2)
    expect(s.resting).toBe(true)
    expect(s.t).toBe(2)
  })
})
