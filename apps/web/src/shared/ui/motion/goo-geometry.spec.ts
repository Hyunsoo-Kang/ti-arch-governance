import { describe, expect, it } from 'vitest'
import { bubbleOffsets, nearestCorner } from './goo-geometry'

describe('bubbleOffsets', () => {
  it('오른쪽 아래 모서리에서는 위→왼쪽으로 90° 부채꼴을 만든다', () => {
    const [a, b, c] = bubbleOffsets(3, 112, 'bottom-right')
    expect(a?.x).toBeCloseTo(0)
    expect(a?.y).toBeCloseTo(-112)
    expect(b?.x).toBeCloseTo(-112 * Math.SQRT1_2)
    expect(b?.y).toBeCloseTo(-112 * Math.SQRT1_2)
    expect(c?.x).toBeCloseTo(-112)
    expect(c?.y).toBeCloseTo(0)
  })
  it('모든 모서리에서 거품은 화면 안쪽을 향하고 반지름 위에 있다', () => {
    const cases = [
      ['top-left', 1, 1],
      ['top-right', -1, 1],
      ['bottom-left', 1, -1],
      ['bottom-right', -1, -1],
    ] as const
    for (const [corner, sx, sy] of cases) {
      for (const p of bubbleOffsets(4, 100, corner)) {
        expect(Math.hypot(p.x, p.y)).toBeCloseTo(100)
        expect(p.x * sx).toBeGreaterThanOrEqual(-1e-9)
        expect(p.y * sy).toBeGreaterThanOrEqual(-1e-9)
      }
    }
  })
  it('거품 하나는 부채꼴 가운데(45°)에 놓는다', () => {
    const [p] = bubbleOffsets(1, 100, 'top-left')
    expect(p?.x).toBeCloseTo(100 * Math.SQRT1_2)
    expect(p?.y).toBeCloseTo(100 * Math.SQRT1_2)
  })
  it('개수가 0이면 빈 배열', () => {
    expect(bubbleOffsets(0, 100, 'bottom-right')).toEqual([])
  })
})

describe('nearestCorner', () => {
  it('화면 사분면으로 가장 가까운 모서리를 고른다', () => {
    expect(nearestCorner(10, 10, 1000, 800)).toBe('top-left')
    expect(nearestCorner(990, 10, 1000, 800)).toBe('top-right')
    expect(nearestCorner(10, 790, 1000, 800)).toBe('bottom-left')
    expect(nearestCorner(600, 500, 1000, 800)).toBe('bottom-right')
  })
})
