import type { Section, StoredAdvice, StoredClaim } from './advice.js'

/**
 * 050 권고 이후 추적: 권고가 남긴 "정할 것"이 실제 ADR로 결정됐는지.
 * 추적하는 것 = 기술 판정(technologies) · 제안 방향(directions) · 정해야 할 것(gaps).
 * 근거·사례·위험·질문은 결정 대상이 아니라 뺀다.
 */
export const TRACKED_SECTIONS = ['technologies', 'directions', 'gaps'] as const satisfies readonly Section[]
export type TrackedSection = (typeof TRACKED_SECTIONS)[number]

/** 낮은 것부터: 열림 → 초안 → 리뷰 중 → 결정됨 */
export const FOLLOW_UP_STATES = ['open', 'drafting', 'in_review', 'decided'] as const
export type FollowUpState = (typeof FOLLOW_UP_STATES)[number]

/** 이어진 ADR 하나의 지금 모습(열람 규칙을 거친 뒤) */
export interface FollowUpAdr {
  code: string
  title: string
  versionNo: number
  /** 결정됨 = 승인 버전이 있다. 반려·대체된 것은 'dropped'로 남겨 보이되 결정으로 치지 않는다 */
  state: 'drafting' | 'in_review' | 'decided' | 'dropped'
}

/** 권고에서 ADR 초안을 만들었을 때 남은 출처(AiApplication adr_draft_created) */
export interface FollowUpLink {
  claimKeys: readonly string[]
  adr: FollowUpAdr
}

export interface FollowUpItem {
  key: string
  section: TrackedSection
  statement: string
  concern: string | null
  technology: string | null
  state: FollowUpState
  adrs: (FollowUpAdr & { via: 'advice' | 'technology' })[]
}

export interface FollowUp {
  items: FollowUpItem[]
  counts: Record<FollowUpState, number>
}

const ADR_RANK: Record<FollowUpAdr['state'], number> = { dropped: 0, drafting: 1, in_review: 2, decided: 3 }

function stateOf(adrs: readonly FollowUpAdr[]): FollowUpState {
  const best = Math.max(0, ...adrs.map((a) => ADR_RANK[a.state]))
  return best === 3 ? 'decided' : best === 2 ? 'in_review' : best === 1 ? 'drafting' : 'open'
}

/**
 * 항목마다 이어진 ADR과 상태를 정한다.
 * - 권고에서 만든 ADR(links): 그 초안에 옮긴 항목에 붙는다.
 * - 같은 프로젝트에서 같은 기술을 다룬 결정된 ADR(byTechnology): 권고를 거치지 않고 만든 결정도 기술 판정에는 이어 준다.
 *   기술 이름만 같은 다른 기술과 섞이지 않게 기술 id로만 잇는다.
 */
export function followUpOf(
  /** advice@1(046 이전)에는 제안 방향·빈칸 구역이 없을 수 있다 */
  advice: { sections: Partial<StoredAdvice['sections']> },
  links: readonly FollowUpLink[],
  byTechnology: ReadonlyMap<string, readonly FollowUpAdr[]> = new Map(),
): FollowUp {
  const items = TRACKED_SECTIONS.flatMap((section) =>
    (advice.sections[section] ?? []).map((claim: StoredClaim): FollowUpItem => {
      const linked = links.filter((l) => l.claimKeys.includes(claim.key)).map((l) => l.adr)
      const seen = new Set(linked.map((a) => a.code))
      const related = (claim.technology?.id ? (byTechnology.get(claim.technology.id) ?? []) : []).filter(
        (a) => a.state === 'decided' && !seen.has(a.code),
      )
      const adrs = [
        ...linked.map((a) => ({ ...a, via: 'advice' as const })),
        ...related.map((a) => ({ ...a, via: 'technology' as const })),
      ].sort((a, b) => ADR_RANK[b.state] - ADR_RANK[a.state])
      return {
        key: claim.key,
        section,
        statement: claim.statement,
        concern: claim.concern ?? null,
        technology: claim.technology?.name ?? null,
        state: stateOf(adrs),
        adrs,
      }
    }),
  )
  const counts = Object.fromEntries(FOLLOW_UP_STATES.map((s) => [s, 0])) as Record<FollowUpState, number>
  for (const item of items) counts[item.state] += 1
  return { items, counts }
}

/** 산출물 상태 → 추적 상태. 승인 버전이 있으면 결정, 아니면 최신 버전 상태 */
export function adrStateOf(input: {
  approved: boolean
  superseded: boolean
  latestStatus: string
}): FollowUpAdr['state'] {
  if (input.superseded) return 'dropped'
  if (input.approved) return 'decided'
  if (input.latestStatus === 'in_review') return 'in_review'
  if (input.latestStatus === 'draft') return 'drafting'
  return 'dropped'
}
