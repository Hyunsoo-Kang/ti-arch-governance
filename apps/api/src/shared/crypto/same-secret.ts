import { timingSafeEqual } from 'node:crypto'

/** 비밀값 비교는 시간 차로 내용이 새지 않게 상수 시간으로 한다 */
export function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
