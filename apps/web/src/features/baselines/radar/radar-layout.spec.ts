import { describe, expect, it } from 'vitest'
import { type BlipInput, layoutRadar, polar, RADAR_RADIUS, ringsOf, sectorsOf } from './radar-layout'

const dist = (p: { x: number; y: number }) => Math.hypot(p.x, p.y)
const blip = (id: string, sector: string, level: BlipInput['level']): BlipInput => ({ id, sector, level })

describe('radar layout (049)', () => {
  it('표준이 가장 안쪽, 금지가 가장 바깥 — 점이 많은 고리가 더 넓다', () => {
    const input = [
      ...Array.from({ length: 9 }, (_, i) => blip(`s${i}`, 'A', 'standard')),
      blip('p', 'A', 'prohibited'),
    ]
    const rings = ringsOf(input)
    expect(rings.standard.inner).toBeLessThan(rings.allowed.inner)
    expect(rings.prohibited.outer).toBeCloseTo(RADAR_RADIUS)
    const width = (l: keyof typeof rings) => rings[l].outer - rings[l].inner
    expect(width('standard')).toBeGreaterThan(width('prohibited'))
    expect(width('assess')).toBeGreaterThan(0)
  })

  it('점이 많은 대분류 부채꼴이 더 넓고, 부채꼴이 한 바퀴를 채운다', () => {
    const sectors = sectorsOf(['A', 'B'], [blip('1', 'A', 'standard'), blip('2', 'A', 'standard')])
    const span = (i: number) => (sectors[i]?.end ?? 0) - (sectors[i]?.start ?? 0)
    expect(span(0)).toBeGreaterThan(span(1))
    expect(sectors[1]?.end).toBeCloseTo(2 * Math.PI)
  })

  it('점은 자기 부채꼴과 고리 안에 놓이고, 같은 입력이면 같은 자리', () => {
    const input = Array.from({ length: 7 }, (_, i) => blip(`t${i}`, '데이터', 'sunset'))
    const layout = layoutRadar(input, ['인프라', '데이터', '백엔드'])
    const { inner, outer } = layout.rings.sunset
    const data = layout.sectors[1]
    if (!data) throw new Error('부채꼴 없음')
    for (const b of layout.blips) {
      expect(dist(b)).toBeGreaterThan(inner)
      expect(dist(b)).toBeLessThan(outer)
      const angle = (Math.atan2(b.x, -b.y) + 2 * Math.PI) % (2 * Math.PI)
      expect(angle).toBeGreaterThan(data.start)
      expect(angle).toBeLessThan(data.end)
    }
    expect(layoutRadar([...input].reverse(), ['인프라', '데이터', '백엔드']).blips).toEqual(layout.blips)
    expect(new Set(layout.blips.map((b) => `${b.x.toFixed(1)},${b.y.toFixed(1)}`)).size).toBe(7)
  })

  it('12시 방향이 0도', () => {
    const p = polar(0, 10)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(-10)
  })
})
