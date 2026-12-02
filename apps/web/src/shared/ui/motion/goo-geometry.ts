export type GooCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export interface GooPoint {
  x: number
  y: number
}

/**
 * 모서리에서 화면 안쪽을 향한 90° 부채꼴 위에 거품 중심을 놓는다(화면 좌표, y는 아래가 +).
 * 첫 거품은 세로 방향(버튼 바로 위/아래), 마지막은 가로 방향.
 */
export function bubbleOffsets(count: number, radius: number, corner: GooCorner): GooPoint[] {
  const bottom = corner.startsWith('bottom')
  const right = corner.endsWith('right')
  const vertical = bottom ? 270 : 90
  const horizontal = right ? 180 : bottom ? 360 : 0
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1)
    const rad = ((vertical + (horizontal - vertical) * t) * Math.PI) / 180
    // -0 대신 0을 돌려 비교·직렬화를 단순하게
    return { x: Math.cos(rad) * radius + 0, y: Math.sin(rad) * radius + 0 }
  })
}

export function nearestCorner(x: number, y: number, width: number, height: number): GooCorner {
  const v = y < height / 2 ? 'top' : 'bottom'
  const h = x < width / 2 ? 'left' : 'right'
  return `${v}-${h}`
}
