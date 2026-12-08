import { invalidField } from '../../../shared/errors/domain-error.js'

/** data-model Client(053): 이름 1~80자, 별칭 최대 10개(각 1~80자) */
export const CLIENT_LIMITS = { name: 80, aliases: 10, alias: 80 } as const

const squash = (raw: string) => raw.trim().replace(/\s+/g, ' ')

export function checkClientName(raw: string): string {
  const name = squash(raw)
  if (name.length === 0 || name.length > CLIENT_LIMITS.name)
    throw invalidField('name', `고객사 이름은 1~${CLIENT_LIMITS.name}자입니다`)
  return name
}

/** 앞뒤 공백을 지우고 빈 별칭·이름과 같은 별칭·겹치는 별칭은 버린다 */
export function checkClientAliases(raw: readonly string[], name: string): string[] {
  const seen = new Set([name.toLowerCase()])
  const aliases: string[] = []
  for (const value of raw.map(squash)) {
    if (value.length === 0 || seen.has(value.toLowerCase())) continue
    if (value.length > CLIENT_LIMITS.alias)
      throw invalidField('aliases', `별칭은 ${CLIENT_LIMITS.alias}자까지입니다`)
    seen.add(value.toLowerCase())
    aliases.push(value)
  }
  if (aliases.length > CLIENT_LIMITS.aliases)
    throw invalidField('aliases', `별칭은 ${CLIENT_LIMITS.aliases}개까지입니다`)
  return aliases
}
