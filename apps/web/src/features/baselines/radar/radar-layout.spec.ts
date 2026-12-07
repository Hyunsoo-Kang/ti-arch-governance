import { describe, expect, it } from 'vitest'
import { layoutBlips, polar, RADAR_RADIUS, ringBounds, sectorsOf } from './radar-layout'

const dist = (p: { x: number; y: number }) => Math.hypot(p.x, p.y)

describe('radar layout (049)', () => {
  it('표준이 가장 안쪽, 금지가 가장 바깥 고리', () => {
    expect(ringBounds('standard').inner).toBeLessThan(ringBounds('allowed').inner)
    expect(ringBounds('prohibited').outer).toBe(RADAR_RADIUS)
  })

  it('점은 자기 부채꼴과 고리 안에 놓이고, 같은 입력이면 같은 자리', () => {
    const sectors = sectorsOf(['인프라', '데이터', '백엔드'])
    const input = Array.from({ length: 7 }, (_, i) => ({
      id: `t${i}`,
      sector: '데이터',
      level: 'sunset' as const,
    }))
    const blips = layoutBlips(input, sectors)
    const { inner, outer } = ringBounds('sunset')
    const data = sectors[1]
    if (!data) throw new Error('부채꼴 없음')
    for (const b of blips) {
      expect(dist(b)).toBeGreaterThan(inner)
      expect(dist(b)).toBeLessThan(outer)
      const angle = (Math.atan2(b.x, -b.y) + 2 * Math.PI) % (2 * Math.PI)
      expect(angle).toBeGreaterThan(data.start)
      expect(angle).toBeLessThan(data.end)
    }
    expect(layoutBlips([...input].reverse(), sectors)).toEqual(blips)
    expect(new Set(blips.map((b) => `${b.x.toFixed(1)},${b.y.toFixed(1)}`)).size).toBe(7)
  })

  it('12시 방향이 0도', () => {
    const p = polar(0, 10)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(-10)
  })
})
