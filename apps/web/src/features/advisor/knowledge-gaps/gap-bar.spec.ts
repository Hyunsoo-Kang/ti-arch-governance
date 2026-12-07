import { describe, expect, it } from 'vitest'
import { barSegments } from './gap-bar'

const tiers = (
  patch: Partial<Record<'internal' | 'standard' | 'reference' | 'material' | 'general', number>>,
) => ({
  internal: 0,
  standard: 0,
  reference: 0,
  material: 0,
  general: 0,
  ...patch,
})

describe('barSegments (048)', () => {
  it('가장 많이 나온 관심사는 꽉 찬 막대, 칸은 사내 기록부터', () => {
    expect(barSegments(tiers({ general: 2, internal: 2 }), 4, 4)).toEqual([
      { tier: 'internal', width: 50 },
      { tier: 'general', width: 50 },
    ])
  })
  it('덜 나온 관심사는 그만큼 짧다', () => {
    expect(barSegments(tiers({ standard: 1 }), 1, 4)).toEqual([{ tier: 'standard', width: 25 }])
  })
  it('비면 칸이 없다', () => {
    expect(barSegments(tiers({}), 0, 4)).toEqual([])
  })
})
