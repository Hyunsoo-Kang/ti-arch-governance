import type { CSSProperties } from 'react'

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

export const BUTTON = 56
export const BUBBLE = 46
export const RADIUS = 112
export const STAGGER_MS = 45
export const TOAST_MS = 2600
export const MARGIN = 24
export const DRAG_THRESHOLD = 6
export const MAX_ITEMS = 4
export const TOAST_MAX = 320
/** 거품·알약이 잘리지 않을 만큼 넉넉한 필터 영역(px) */
export const GOO_BOX = 720

/**
 * 거품 이름표는 버튼에서 멀어지는 쪽에 둔다. 거의 세로로 놓인 거품은 위·아래, 나머지는 좌·우.
 * (모두 한쪽에 두면 맨 위 거품의 이름표가 45° 거품을 덮는다)
 */
export function labelSide(o: { x: number; y: number } | undefined): string {
  if (!o) return 'top-1/2 right-full mr-2 -translate-y-1/2'
  if (Math.abs(o.y) > Math.abs(o.x) * 2)
    return o.y < 0 ? 'bottom-full mb-2 left-1/2 -translate-x-1/2' : 'top-full mt-2 left-1/2 -translate-x-1/2'
  return o.x < 0 ? 'top-1/2 right-full mr-2 -translate-y-1/2' : 'top-1/2 left-full ml-2 -translate-y-1/2'
}

export function anchorStyle(corner: GooCorner): CSSProperties {
  // 버튼 중심이 기준점이라 반지름만큼 더 들어온다. 노치·홈 막대는 safe-area로 피한다
  const edge = `${MARGIN + BUTTON / 2}px`
  const style: CSSProperties = {}
  if (corner.endsWith('right')) style.right = `calc(${edge} + env(safe-area-inset-right, 0px))`
  else style.left = `calc(${edge} + env(safe-area-inset-left, 0px))`
  if (corner.startsWith('bottom')) style.bottom = `calc(${edge} + env(safe-area-inset-bottom, 0px))`
  else style.top = `calc(${edge} + env(safe-area-inset-top, 0px))`
  return style
}

/** 끌던 위치를 유지한 채 새 모서리 기준점으로 옮겼을 때의 오프셋. 모서리 여백은 좌우·상하 대칭으로 본다 */
export function releaseOffset(
  anchor: GooPoint,
  at: GooPoint,
  from: GooCorner,
  to: GooCorner,
  width: number,
  height: number,
): GooPoint {
  const mx = from.endsWith('right') ? width - anchor.x : anchor.x
  const my = from.startsWith('bottom') ? height - anchor.y : anchor.y
  const ax = to.endsWith('right') ? width - mx : mx
  const ay = to.startsWith('bottom') ? height - my : my
  return { x: at.x - ax, y: at.y - ay }
}
