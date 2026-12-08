import { describe, expect, it } from 'vitest'
import type { ConcernSummary, StoredClaim, Tier } from './advice.js'
import { aggregateGaps, concernKey, type GapSource, matchesGap } from './knowledge-gaps.js'

const concern = (name: string, tier: Tier, keys: string[] = [], gap = false): ConcernSummary => ({
  name,
  tier,
  claimKeys: keys,
  gap,
})
const gapClaim = (key: string, statement: string) => ({ key, statement }) as StoredClaim

let n = 0
const source = (
  concerns: ConcernSummary[],
  patch: Partial<GapSource> = {},
  gaps: StoredClaim[] = [],
): GapSource => ({
  requestId: `r${++n}`,
  requesterId: 'u1',
  stage: 'rfp',
  division: 'FIN',
  finishedAt: new Date(`2026-12-0${n % 9 || 1}T00:00:00Z`),
  advice: { concerns, sections: { gaps } as never },
  ...patch,
})

describe('concernKey (048)', () => {
  it('띄어쓰기·대소문자·가운뎃점 표기 차이는 같은 관심사', () => {
    expect(concernKey('온프레미스 GPU')).toBe(concernKey('온프레미스GPU'))
    expect(concernKey('인증·권한')).toBe(concernKey('인증 / 권한'))
    expect(concernKey('Kafka')).toBe(concernKey('kafka'))
  })
})

describe('aggregateGaps (048 사내 지식 공백 지도)', () => {
  it('사내 기록 근거 없이 반복되는 관심사를 앞에 — 권고 하나에선 한 번(가장 높은 등급)', () => {
    const out = aggregateGaps([
      source([concern('비전 AI', 'general'), concern('배치', 'internal'), concern('비전AI', 'standard')]),
      source([concern('비전 AI', 'reference'), concern('배치', 'internal')]),
      source([concern('배치', 'standard'), concern('현행 시스템', 'standard')], {
        stage: 'presales',
        division: 'AIR',
      }),
    ])
    expect(out.map((g) => [g.name, g.requests, g.gapRequests])).toEqual([
      ['비전 AI', 2, 2],
      ['배치', 3, 1],
    ])
    expect(out[0]?.tiers).toMatchObject({ standard: 1, reference: 1, general: 0 })
    expect(out[1]?.divisions).toEqual({ FIN: 2, AIR: 1 })
    expect(out[1]?.stages).toEqual({ presales: 1, rfp: 2 })
  })

  it('정해야 할 것 문장을 최근 것부터 셋까지, 같은 문장은 한 번', () => {
    const out = aggregateGaps([
      source(
        [concern('오프라인', 'general', ['G-1', 'G-2'], true)],
        { finishedAt: new Date('2026-12-01T00:00:00Z') },
        [gapClaim('G-1', '옛 빈칸'), gapClaim('G-2', '같은 빈칸')],
      ),
      source(
        [concern('오프라인', 'general', ['G-1'], true)],
        { finishedAt: new Date('2026-12-05T00:00:00Z') },
        [gapClaim('G-1', '같은 빈칸')],
      ),
    ])
    expect(out[0]).toMatchObject({ openRequests: 2, openItems: ['같은 빈칸', '옛 빈칸'] })
    expect(out[0]?.lastSeenAt.toISOString()).toBe('2026-12-05T00:00:00.000Z')
    expect(out[0]?.sources.map((s) => s.finishedAt.getUTCDate())).toEqual([5, 1])
  })

  it('관심사가 없는 권고는 건너뛴다', () => {
    expect(aggregateGaps([source([])])).toEqual([])
  })
})

describe('matchesGap (048 검색)', () => {
  const gap = { name: '데이터 이관', openItems: ['이관 중 SSO 인증 방식'] }
  it('띄어쓰기·대소문자를 무시하고 이름이나 정해야 할 것에서 찾는다', () => {
    expect(matchesGap(gap, '데이터이관')).toBe(true)
    expect(matchesGap(gap, 'sso')).toBe(true)
    expect(matchesGap(gap, '배치')).toBe(false)
  })
  it('빈 검색어는 모두', () => {
    expect(matchesGap(gap, '  ')).toBe(true)
  })
})
