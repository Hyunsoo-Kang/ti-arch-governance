import { sameSecret } from '../crypto/same-secret.js'

export interface ClientIpInput {
  headerSecret: string | undefined
  headerClientIp: string | undefined
  socketIp: string | undefined
  expectedSecret: string
}

export function resolveClientIp(input: ClientIpInput): string | null {
  const trusted = input.headerSecret !== undefined && sameSecret(input.headerSecret, input.expectedSecret)
  const candidate = trusted ? input.headerClientIp : input.socketIp
  if (!candidate) return null
  return candidate.replace(/^::ffff:/, '')
}
