import {
  type ConcernSummary,
  type Coverage,
  CURRENT_SYSTEM_CONCERN,
  type Experience,
  OPEN_SECTIONS,
  SECTIONS,
  type Section,
  type StoredAdvice,
  type StoredClaim,
  type Tier,
  TIERS,
} from './advice.js'

/** 이 회사가 실제로 내린 결정·판정 */
const INTERNAL = ['ADR-', 'REV-', 'CMP-']
/** 회사 기준선·원칙 */
const STANDARD = ['PRN-', 'BSL-']

const rank = (tier: Tier): number => TIERS.indexOf(tier)
const higher = (a: Tier, b: Tier): Tier => (rank(a) <= rank(b) ? a : b)

/**
 * 047 근거 등급: 확인된 인용·시스템 판정·시스템이 붙인 사실·첨부 쪽으로 정한다(높은 것 하나).
 * 확인되지 않은 인용(removed)은 없는 것과 같다.
 */
export function tierOf(claim: StoredClaim): Tier {
  const refs = claim.citations.filter((c) => c.verdict !== 'removed').map((c) => c.ref)
  if (refs.some((r) => INTERNAL.some((p) => r.startsWith(p)))) return 'internal'
  if (refs.some((r) => STANDARD.some((p) => r.startsWith(p))) || claim.basis === 'baseline') return 'standard'
  if ((claim.facts?.length ?? 0) > 0) return 'reference'
  if (claim.sourceRefs.length > 0) return 'material'
  return 'general'
}

/**
 * 충족도 수준: 사실 주장(질문·가정·빈칸 제외) 가운데
 * - grounded: 사내 기록 근거가 하나라도 있다
 * - thin: 사내 기록은 없지만 기준·원칙이나 공개 정보 근거는 있다
 * - none: 회사·공개 근거가 하나도 없다(제출 자료·일반 지식뿐이거나 주장이 없다)
 */
export function coverageOf(advice: StoredAdvice): Coverage {
  const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>
  for (const section of SECTIONS) {
    if (OPEN_SECTIONS.includes(section)) continue
    for (const claim of advice.sections[section]) counts[claim.tier ?? tierOf(claim)]++
  }
  const level = counts.internal > 0 ? 'grounded' : counts.standard + counts.reference > 0 ? 'thin' : 'none'
  return { counts, level }
}

/** 관심사 지도: 관심사마다 가장 높은 등급과 빈칸 여부. 처음 나온 순서대로 */
export function concernsOf(advice: StoredAdvice): ConcernSummary[] {
  const byName = new Map<string, ConcernSummary>()
  for (const section of SECTIONS) {
    for (const claim of advice.sections[section]) {
      const name = claim.concern?.trim()
      if (!name) continue
      const gap = section === 'gaps'
      // 빈칸·질문·가정은 근거를 세지 않는다 — 그 관심사에 사실 주장이 하나도 없으면 일반 지식으로 둔다
      const tier: Tier = OPEN_SECTIONS.includes(section) ? 'general' : (claim.tier ?? tierOf(claim))
      const seen = byName.get(name)
      if (!seen) {
        byName.set(name, { name, tier, claimKeys: [claim.key], gap })
        continue
      }
      seen.tier = higher(seen.tier, tier)
      seen.claimKeys.push(claim.key)
      seen.gap ||= gap
    }
  }
  return [...byName.values()]
}

/** 사내 기록이 있는 관심사가 이만큼 이상이면 해 본 유형 */
const FAMILIAR_SHARE = 0.6

/**
 * 해 본 유형인가(047): RFP든 사전영업이든 사내에 기록이 없는 관심사가 많으면 처음 해 보는 일이다.
 * 관심사가 하나도 없으면(옛 권고 등) 사내 기록이 있는지로만 본다.
 */
export function experienceOf(advice: StoredAdvice): Experience {
  const concerns = (advice.concerns ?? concernsOf(advice)).filter((c) => c.name !== CURRENT_SYSTEM_CONCERN)
  const known = concerns.filter((c) => c.tier === 'internal').map((c) => c.name)
  const similar = advice.sections.similar.filter((c) => (c.tier ?? tierOf(c)) === 'internal').length
  const unknown = concerns.filter((c) => c.tier !== 'internal').map((c) => c.name)
  const grounded = (advice.coverage ?? coverageOf(advice)).level === 'grounded'
  const level =
    concerns.length === 0
      ? grounded
        ? 'partial'
        : 'new'
      : known.length === 0
        ? 'new'
        : known.length / concerns.length >= FAMILIAR_SHARE
          ? 'familiar'
          : 'partial'
  return { level, known, unknown, similar }
}

/** 검증·판정이 끝난 권고에 등급·충족도·관심사 지도를 채운다(저장 전에 한 번) */
export function applyGrounding(advice: StoredAdvice): StoredAdvice {
  for (const section of SECTIONS) for (const claim of advice.sections[section]) claim.tier = tierOf(claim)
  advice.coverage = coverageOf(advice)
  advice.concerns = concernsOf(advice)
  return advice
}

/**
 * 저장된 권고를 지금 모양으로: advice@1(007~046)에는 047 구역·등급·충족도가 없다.
 * 저장값은 바꾸지 않고 읽을 때만 채운다.
 */
export function normalizeAdvice(body: StoredAdvice): StoredAdvice {
  // advice@1에는 047 구역 열쇠가 없다 — 저장 모양은 열쇠가 빠질 수 있는 것으로 읽는다
  const stored: Partial<Record<Section, StoredClaim[]>> = body.sections
  const sections = Object.fromEntries(
    SECTIONS.map((s): [Section, StoredClaim[]] => [s, stored[s] ?? []]),
  ) as Record<Section, StoredClaim[]>
  const advice: StoredAdvice = { ...body, sections, assumptionChecks: body.assumptionChecks ?? [] }
  return advice.coverage && advice.concerns ? advice : applyGrounding(advice)
}
