import { describe, expect, it } from 'vitest'
import { MELT_MS, meltFrame, meltProgress, smoothstep } from './melt'

describe('melt', () => {
  it('smoothstep은 양 끝에서 멈추고 가운데는 0.5다', () => {
    expect(smoothstep(-1)).toBe(0)
    expect(smoothstep(0)).toBe(0)
    expect(smoothstep(0.5)).toBe(0.5)
    expect(smoothstep(1)).toBe(1)
    expect(smoothstep(2)).toBe(1)
  })

  it('진행도는 1.05초에 끝나고 순번마다 늦게 시작한다', () => {
    expect(meltProgress(MELT_MS, 0)).toBe(1)
    expect(meltProgress(MELT_MS / 2, 0)).toBe(0.5)
    expect(meltProgress(40, 1, 45)).toBe(0)
    expect(meltProgress(MELT_MS + 45, 1, 45)).toBe(1)
  })

  it('끝나면 필터를 없애고 불투명해진다', () => {
    expect(meltFrame(1)).toEqual({ filter: 'none', opacity: 1 })
    expect(meltFrame(1.2)).toEqual({ filter: 'none', opacity: 1 })
  })

  it('흐림은 8/f-8을 100px로 묶고 불투명도는 f^0.4다', () => {
    expect(meltFrame(0)).toEqual({ filter: 'blur(100px)', opacity: 0 })
    expect(meltFrame(0.01).filter).toBe('blur(100px)')
    expect(meltFrame(0.5)).toEqual({ filter: 'blur(8px)', opacity: 0.5 ** 0.4 })
    expect(meltFrame(0.25).filter).toBe('blur(24px)')
  })
})
