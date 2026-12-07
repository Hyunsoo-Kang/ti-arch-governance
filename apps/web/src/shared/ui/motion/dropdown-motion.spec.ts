import { describe, expect, it } from 'vitest'
import { DropdownMotion } from './dropdown-motion'

const settle = (motion: DropdownMotion) => {
  for (let i = 0; i < 2000; i += 1) for (const s of motion.all) s.step(1 / 240)
}

describe('DropdownMotion', () => {
  it('불러오는 중(선택지 1개)에 연 메뉴는 선택지가 도착해도 열린 채 새 높이로 펼쳐진다(033)', () => {
    const motion = new DropdownMotion(6, 48)
    motion.fit(1, 60)
    const height = motion.height
    motion.toggle(true, 60)
    for (const row of motion.rows) row.to(1) // 화면이 차례로 띄우는 줄
    settle(motion)

    motion.fit(41, 300)
    settle(motion)

    expect(motion.height).toBe(height)
    expect(motion.height.x).toBeCloseTo(300, 1)
    expect(motion.rows).toHaveLength(41)
    expect(motion.rows.every((row) => row.t === 1)).toBe(true)
  })

  it('닫힌 메뉴는 선택지 수가 바뀌어도 닫힌 채로 둔다', () => {
    const motion = new DropdownMotion(6, 48)
    motion.fit(1, 60)
    motion.fit(5, 252)
    settle(motion)
    expect(motion.height.x).toBe(0)
    expect(motion.rows.every((row) => row.t === 0)).toBe(true)
  })

  it('선택지가 줄면 줄 스프링도 줄고, 닫으면 높이가 0으로 간다', () => {
    const motion = new DropdownMotion(6, 48)
    motion.fit(10, 300)
    motion.toggle(true, 300)
    motion.fit(3, 156)
    expect(motion.rows).toHaveLength(3)
    expect(motion.height.t).toBe(156)
    motion.toggle(false, 156)
    expect(motion.height.t).toBe(0)
  })
})
