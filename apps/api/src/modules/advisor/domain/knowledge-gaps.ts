import {
  type Stage as AdviceStage,
  CURRENT_SYSTEM_CONCERN,
  type Section,
  type StoredAdvice,
  type Tier,
  TIERS,
} from './advice.js'

/** 한 관심사에서 보여 줄 '정해야 할 것' 수와 길이 — 무엇이 비었는지 감만 잡히게 */
const MAX_OPEN_ITEMS = 3
const OPEN_ITEM_CHARS = 160

/** 공백 지도 재료: 끝난 권고 하나 */
export interface GapSource {
  requestId: string
  requesterId: string
  stage: AdviceStage
  division: string | null
  finishedAt: Date
  advice: Pick<StoredAdvice, 'concerns' | 'sections'>
}

export interface ConcernGap {
  name: string
  /** 이 관심사가 나온 권고 수 */
  requests: number
  /** 그중 사내 기록(ADR·리뷰·평가) 근거가 없던 권고 수 */
  gapRequests: number
  /** 권고마다 그 관심사가 받은 가장 높은 등급의 분포 */
  tiers: Record<Tier, number>
  /** '정해야 할 것'으로 남은 권고 수 */
  openRequests: number
  divisions: Record<string, number>
  stages: Record<AdviceStage, number>
  lastSeenAt: Date
  /** 정해야 할 것 문장 몇 개(최근 것부터) */
  openItems: string[]
  /** 이 관심사가 나온 요청(최근 것부터) — 누가 열어 볼 수 있는지는 부르는 쪽이 거른다 */
  sources: { requestId: string; requesterId: string; finishedAt: Date }[]
}

/**
 * 같은 관심사로 묶는 열쇠: AI가 붙인 이름이라 띄어쓰기·대소문자·가운뎃점 표기가 흔들린다.
 * 뜻이 같은 다른 말(인증 ↔ 로그인)까지 묶지는 않는다
 */
export function concernKey(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·・,/&+_-]+/g, '')
}

const emptyTiers = (): Record<Tier, number> =>
  Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<Tier, number>
const rank = (tier: Tier) => TIERS.indexOf(tier)

/**
 * 048 사내 지식 공백 지도: 끝난 권고들의 관심사 지도(047)를 모아, 사내 기록 근거 없이 반복해서 나오는 관심사를 앞에 세운다.
 * 권고 하나에 같은 관심사가 여러 번 나와도 한 번으로 센다(가장 높은 등급)
 */
export function aggregateGaps(sources: readonly GapSource[]): ConcernGap[] {
  const byKey = new Map<string, ConcernGap & { names: Map<string, number> }>()
  const recent = [...sources].sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime())
  for (const source of recent) {
    const inThis = new Map<string, { name: string; tier: Tier; gap: boolean; keys: string[] }>()
    for (const concern of source.advice.concerns ?? []) {
      const name = concern.name.trim()
      if (!name || name === CURRENT_SYSTEM_CONCERN) continue
      const key = concernKey(name)
      if (!key) continue
      const seen = inThis.get(key)
      if (!seen) inThis.set(key, { name, tier: concern.tier, gap: concern.gap, keys: [...concern.claimKeys] })
      else {
        if (rank(concern.tier) < rank(seen.tier)) seen.tier = concern.tier
        seen.gap ||= concern.gap
        seen.keys.push(...concern.claimKeys)
      }
    }
    for (const [key, c] of inThis) {
      let row = byKey.get(key)
      if (!row) {
        row = {
          name: c.name,
          names: new Map(),
          requests: 0,
          gapRequests: 0,
          tiers: emptyTiers(),
          openRequests: 0,
          divisions: {},
          stages: { presales: 0, rfp: 0 },
          lastSeenAt: source.finishedAt,
          openItems: [],
          sources: [],
        }
        byKey.set(key, row)
      }
      row.names.set(c.name, (row.names.get(c.name) ?? 0) + 1)
      row.requests++
      row.tiers[c.tier]++
      if (c.tier !== 'internal') row.gapRequests++
      if (c.gap) row.openRequests++
      const division = source.division ?? 'NONE'
      row.divisions[division] = (row.divisions[division] ?? 0) + 1
      row.stages[source.stage]++
      row.sources.push({
        requestId: source.requestId,
        requesterId: source.requesterId,
        finishedAt: source.finishedAt,
      })
      if (row.openItems.length < MAX_OPEN_ITEMS) {
        for (const statement of openStatements(source.advice.sections, c.keys)) {
          if (row.openItems.length >= MAX_OPEN_ITEMS) break
          if (!row.openItems.includes(statement)) row.openItems.push(statement)
        }
      }
    }
  }
  return [...byKey.values()]
    .map(({ names, ...row }) => ({ ...row, name: mostUsed(names) ?? row.name }))
    .sort(
      (a, b) =>
        b.gapRequests - a.gapRequests ||
        b.openRequests - a.openRequests ||
        b.requests - a.requests ||
        b.lastSeenAt.getTime() - a.lastSeenAt.getTime(),
    )
}

/** 관심사의 '정해야 할 것' 문장(빈칸 구역만) */
function openStatements(
  sections: Partial<Record<Section, { key: string; statement: string }[]>>,
  keys: string[],
) {
  return (sections.gaps ?? [])
    .filter((c) => keys.includes(c.key))
    .map((c) =>
      c.statement.length > OPEN_ITEM_CHARS ? `${c.statement.slice(0, OPEN_ITEM_CHARS - 1)}…` : c.statement,
    )
}

/** 같은 열쇠로 묶인 이름 가운데 가장 많이 쓴 표기 */
function mostUsed(names: Map<string, number>): string | undefined {
  return [...names.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/**
 * 검색: 관심사 이름(표기 차이 무시)이나 정해야 할 것 문장에 검색어가 들어 있으면.
 * 빈 검색어는 모두
 */
export function matchesGap(gap: Pick<ConcernGap, 'name' | 'openItems'>, q: string): boolean {
  const key = concernKey(q)
  if (!key) return true
  return concernKey(gap.name).includes(key) || gap.openItems.some((item) => concernKey(item).includes(key))
}
