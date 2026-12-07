import { describe, expect, it } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import type { StoredAdvice, StoredClaim } from '../domain/advice.js'
import type { ArtifactDigest } from './artifact-digest.js'
import { ClaimSupportJudge, evidenceExcerpt, supportLevel, supportSummary } from './claim-support.js'
import type { JudgeInput } from './judge.js'

const actor: Subject = { userId: 'u1', active: true, assignments: [] }

const bsl: ArtifactDigest = {
  citation: 'BSL-TA-0001@v2',
  type: 'BSL',
  title: '금융 캐시 기준선',
  divisions: ['FIN'],
  project: null,
  current: true,
  currentVersionNo: 2,
  itemKeys: ['#3'],
  level: 'full',
  content: {
    summary: '요약',
    items: [
      { citation: 'BSL-TA-0001@v2 #1', technology: 'Memcached', level: 'allowed' },
      { citation: 'BSL-TA-0001@v2 #3', technology: 'Redis', level: 'sunset', versions: '7.x' },
    ],
  },
}

const claim = (key: string, statement: string, refs: string[]): StoredClaim => ({
  key,
  statement,
  rationale: '',
  confidence: 'high',
  conflict: false,
  citations: refs.map((ref) => ({ ref, verdict: 'verified' as const })),
  sourceRefs: [],
  grounded: true,
})

const advice = (claims: StoredClaim[]): StoredAdvice => ({
  schema: 'advice@1',
  summary: '',
  scopeNote: null,
  sections: {
    principles: [],
    technologies: claims,
    decisions: [],
    similar: [],
    risks: [],
    current: [],
    directions: [],
    questions: [],
    assumptions: [],
    gaps: [],
  },
})

describe('인용 뒷받침 (011 US1)', () => {
  it('확률 경계: 0.3 미만 근거 약함, 0.7 미만 확인 필요', () => {
    expect(supportLevel(0.03)).toBe('weak')
    expect(supportLevel(0.3)).toBe('check')
    expect(supportLevel(0.69)).toBe('check')
    expect(supportLevel(0.7)).toBe('supported')
  })

  it('요약은 판정한 주장만 센다', () => {
    expect(supportSummary([undefined, undefined])).toBeNull()
    expect(
      supportSummary([
        { probability: 0.1, model: 'j' },
        { probability: 0.5, model: 'j' },
        { probability: 0.9, model: 'j' },
        undefined,
      ]),
    ).toEqual({ judged: 3, weak: 1, check: 1 })
  })

  it('기준선 항목 인용은 그 항목의 기술·채택 수준만 발췌한다', () => {
    const text = evidenceExcerpt(bsl, 'BSL-TA-0001@v2 #3')
    expect(text).toContain('Redis')
    expect(text).toContain('채택 수준: 퇴출 예정')
    expect(text).not.toContain('Memcached')
  })

  it('리뷰 항목 인용은 그 항목만, 산출물 인용은 요약과 본문 일부', () => {
    const rev: ArtifactDigest = {
      ...bsl,
      type: 'REV',
      title: '리뷰',
      content: { checklist: [{ key: 'C-2', question: '이중화?', answer: 'no', note: '' }], findings: [] },
    }
    expect(evidenceExcerpt(rev, 'REV-0004@v1 C-2')).toContain('이중화?')
    const adr: ArtifactDigest = {
      ...bsl,
      type: 'ADR',
      title: '결정',
      content: { summary: '카프카 채택', body: { x: 'y'.repeat(2000) } },
    }
    const text = evidenceExcerpt(adr, 'ADR-0012@v3')
    expect(text).toContain('카프카 채택')
    expect(text.length).toBeLessThanOrEqual(701)
  })

  it('검증된 쌍마다 noul 하나로 묻고, 주장에는 가장 높은 확률을 붙인다', async () => {
    const asked: JudgeInput[] = []
    const gate = {
      run: (_a: Subject, _f: string, input: JudgeInput) => {
        asked.push(input)
        return Promise.resolve({
          model: 'jev-1.14.0',
          inputTokens: 1,
          latencyMs: 1,
          answers: { p1: { type: 'noul', noul: 0.03 }, p2: { type: 'noul', noul: 0.8 } },
        })
      },
    }
    const digests = {
      digest: (_a: Subject, base: string) => Promise.resolve(base === 'BSL-TA-0001@v2' ? bsl : null),
    }
    const divisions = { idOf: () => Promise.resolve('fin-id') }
    const judge = new ClaimSupportJudge(gate as never, digests as never, divisions as never)
    const a = advice([
      claim('T-1', 'Redis는 허용 수준이다', ['BSL-TA-0001@v2 #3']),
      claim('T-2', '캐시는 Memcached를 쓴다', ['BSL-TA-0001@v2 #1', 'BSL-TA-0001@v2 #3']),
    ])
    a.sections.technologies[1]?.citations.push({ ref: 'ADR-0001@v1', verdict: 'removed' })
    const result = await judge.forAdvice(actor, a, { requestId: 'r1', divisionId: null })
    expect(result).not.toBeNull()
    expect(Object.keys(asked[0]?.questions ?? {})).toEqual(['p1', 'p2', 'p3'])
    if (result) judge.applyToAdvice(a, result)
    expect(a.sections.technologies[0]?.support).toEqual({ probability: 0.03, model: 'jev-1.14.0' })
    expect(a.sections.technologies[0]?.citations[0]?.support).toBe(0.03)
    expect(a.sections.technologies[1]?.support).toEqual({ probability: 0.8, model: 'jev-1.14.0' })
    expect(a.sections.technologies[1]?.citations[2]?.support).toBeUndefined()
  })

  it('판정이 없으면(꺼짐·실패) 아무것도 붙이지 않는다', async () => {
    const judge = new ClaimSupportJudge(
      { run: () => Promise.resolve(null) } as never,
      { digest: () => Promise.resolve(bsl) } as never,
      { idOf: () => Promise.resolve(null) } as never,
    )
    const a = advice([claim('T-1', 'x', ['BSL-TA-0001@v2 #3'])])
    expect(await judge.forAdvice(actor, a, { requestId: 'r1', divisionId: null })).toBeNull()
    expect(a.sections.technologies[0]?.support).toBeUndefined()
  })
})
