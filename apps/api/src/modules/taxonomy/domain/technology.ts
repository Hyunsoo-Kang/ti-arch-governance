import { TECH_NAME_MAX } from '@tig/rules'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'

export const ALIAS_MAX = 60
export const ALIASES_MAX = 10

interface Named {
  name: string
  aliases: readonly string[]
  active: boolean
}

export interface NamedRow extends Named {
  normalizedName: string
  normalizedAliases: readonly string[]
  mergedInto: Named | null
}

/** 같은 기술 판정용 값: 소문자로 바꾸고 공백·하이픈·점을 뺀다("Node.js" = "NodeJS"). */
export function normalizeTechName(name: string): string {
  return name.toLowerCase().replace(/[\s.-]+/g, '')
}

/**
 * 정규화한 이름·별칭이 낱말과 같은 것들의 이름과 별칭(070 FR-008). 병합된 것은 남는 쪽으로 읽고, 사용 중지된 것은 뺀다.
 * 여러 개에 맞으면 모두 모은다
 */
export function namesByWord(words: readonly string[], rows: readonly NamedRow[]): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const word of words) {
    const key = normalizeTechName(word)
    const names = rows
      .filter((r) => r.normalizedName === key || r.normalizedAliases.includes(key))
      .map((r) => r.mergedInto ?? r)
      .filter((r) => r.active)
      .flatMap((r) => [r.name, ...r.aliases])
    if (names.length > 0) found.set(word, [...new Set(names)])
  }
  return found
}

export function checkTechName(name: string): { name: string; normalized: string } {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const normalized = normalizeTechName(trimmed)
  if (trimmed.length < 1 || trimmed.length > TECH_NAME_MAX || normalized.length === 0)
    throw invalidField('name', `기술 이름은 1~${TECH_NAME_MAX}자입니다`)
  return { name: trimmed, normalized }
}

/** 별칭을 정리한다. 이름과 같거나 서로 겹치는 별칭은 하나만 남긴다. */
export function checkAliases(
  aliases: readonly string[],
  normalizedName: string,
): { aliases: string[]; normalized: string[] } {
  const kept: string[] = []
  const seen = new Set<string>([normalizedName])
  for (const raw of aliases) {
    const alias = raw.trim().replace(/\s+/g, ' ')
    if (alias.length === 0) continue
    if (alias.length > ALIAS_MAX) throw invalidField('aliases', `별칭은 ${ALIAS_MAX}자 이하입니다`)
    const key = normalizeTechName(alias)
    if (key.length === 0 || seen.has(key)) continue
    seen.add(key)
    kept.push(alias)
  }
  if (kept.length > ALIASES_MAX) throw invalidField('aliases', `별칭은 ${ALIASES_MAX}개까지입니다`)
  return { aliases: kept, normalized: kept.map(normalizeTechName) }
}

export interface TechState {
  id: string
  mergedIntoId: string | null
}

export function checkMerge(from: TechState, into: TechState): void {
  if (from.id === into.id) throw new DomainError('conflict', '자기 자신으로 병합할 수 없음')
  if (from.mergedIntoId !== null || into.mergedIntoId !== null)
    throw new DomainError('conflict', '이미 병합된 기술은 병합할 수 없음')
}

/** 병합된 기술은 남는 기술로 해석한다(체인 없음). */
export function resolveTech<T extends TechState>(tech: T, byId: ReadonlyMap<string, T>): T {
  return tech.mergedIntoId ? (byId.get(tech.mergedIntoId) ?? tech) : tech
}

export { TECH_NAME_MAX }
