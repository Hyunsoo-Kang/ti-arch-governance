import { timingSafeEqual } from 'node:crypto'

export interface ClientIpInput {
  headerSecret: string | undefined
  headerClientIp: string | undefined
  socketIp: string | undefined
  expectedSecret: string
}

function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function resolveClientIp(input: ClientIpInput): string | null {
  const trusted = input.headerSecret !== undefined && sameSecret(input.headerSecret, input.expectedSecret)
  const candidate = trusted ? input.headerClientIp : input.socketIp
  if (!candidate) return null
  return candidate.replace(/^::ffff:/, '')
}
