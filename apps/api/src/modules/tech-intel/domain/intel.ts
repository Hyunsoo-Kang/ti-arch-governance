/** 043 기술 동향 — 외부 응답과 무관한 순수 규칙(출처 연결·버전 주기·새 소식 고르기) */

export interface ReleaseCycle {
  /** 주기 이름(예 3.2, 17, 2024.1) */
  name: string
  releaseDate: string | null
  /** 지원 종료일(없으면 미정) */
  eolFrom: string | null
  isEol: boolean
  isLts: boolean
  latest: { name: string; date: string | null } | null
}

export interface EolProductRef {
  name: string
  label: string
  aliases: readonly string[]
}

export type Severity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW'
export const SEVERITIES: readonly Severity[] = ['CRITICAL', 'HIGH', 'MODERATE', 'LOW']

const norm = (value: string): string => value.toLowerCase().replace(/[\s._-]+/g, '')

/** 기술 이름·별칭이 endoflife.date 제품 이름·표시 이름·별칭과 똑같으면(공백·점·하이픈 무시) 그 제품. 여럿이면 연결하지 않는다 */
export function matchEolProduct(
  technology: { name: string; aliases: readonly string[] },
  products: readonly EolProductRef[],
): string | null {
  const names = new Set([technology.name, ...technology.aliases].map(norm))
  const hits = products.filter((p) => [p.name, p.label, ...p.aliases].some((n) => names.has(norm(n))))
  return hits.length === 1 && hits[0] ? hits[0].name : null
}

/** OSV가 버전으로 취약점을 찾을 수 있는 패키지 생태계(purl type) */
const OSV_PURL_TYPES = ['maven', 'npm', 'pypi', 'nuget', 'golang', 'cargo', 'gem', 'composer', 'pub', 'hex']

/** endoflife.date identifiers 중 OSV로 조회할 수 있는 첫 purl(버전·한정자 없이) */
export function pickOsvPackage(identifiers: readonly { type: string; id: string }[]): string | null {
  for (const { type, id } of identifiers) {
    if (type !== 'purl') continue
    const purl = id.split(/[@?#]/)[0] ?? ''
    const kind = /^pkg:([^/]+)\//.exec(purl)?.[1]
    if (kind && OSV_PURL_TYPES.includes(kind)) return purl
  }
  return null
}

/** 버전이 속한 릴리스 주기: 주기 이름이 버전의 앞부분(점 단위)과 같은 것 중 가장 긴 것. 예 3.2.5 → 3.2, 17.0.2 → 17 */
export function cycleOf(version: string, cycles: readonly ReleaseCycle[]): ReleaseCycle | null {
  const v = version.trim().replace(/^v/i, '')
  let best: ReleaseCycle | null = null
  for (const cycle of cycles) {
    const name = cycle.name.replace(/^v/i, '')
    if (v === name || v.startsWith(`${name}.`)) if (!best || name.length > best.name.length) best = cycle
  }
  return best
}

export type EolState = 'eol' | 'soon' | 'supported' | 'unknown'

/** 지원 종료 상태. soon = 오늘부터 days일 안에 끝남 */
export function eolState(cycle: ReleaseCycle | null, today: string, days = 90): EolState {
  if (!cycle) return 'unknown'
  if (cycle.isEol || (cycle.eolFrom !== null && cycle.eolFrom <= today)) return 'eol'
  if (cycle.eolFrom === null) return 'supported'
  const limit = new Date(`${today}T00:00:00Z`)
  limit.setUTCDate(limit.getUTCDate() + days)
  return cycle.eolFrom <= limit.toISOString().slice(0, 10) ? 'soon' : 'supported'
}

/** 가장 최근 릴리스(주기들의 latest 중 날짜가 가장 늦은 것; 날짜가 없으면 첫 주기) */
export function latestRelease(cycles: readonly ReleaseCycle[]): { name: string; date: string | null } | null {
  const withLatest = cycles.flatMap((c) => (c.latest ? [c.latest] : []))
  if (withLatest.length === 0) return null
  return withLatest.reduce((a, b) => ((b.date ?? '') > (a.date ?? '') ? b : a))
}

/** OSV 심각도 문자열을 네 등급으로. 모르면 null */
export function severityOf(value: unknown): Severity | null {
  if (typeof value !== 'string') return null
  const upper = value.toUpperCase()
  if (upper === 'MEDIUM') return 'MODERATE'
  return (SEVERITIES as readonly string[]).includes(upper) ? (upper as Severity) : null
}

export const severityRank = (s: Severity | null): number => (s ? SEVERITIES.indexOf(s) : SEVERITIES.length)
