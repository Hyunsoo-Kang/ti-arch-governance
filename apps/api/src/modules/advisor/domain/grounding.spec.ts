import { describe, expect, it } from 'vitest'
import { SECTIONS, type Section, type StoredAdvice, type StoredClaim } from './advice.js'
import { applyGrounding, experienceOf, normalizeAdvice, tierOf } from './grounding.js'

const claim = (key: string, patch: Partial<StoredClaim> = {}): StoredClaim => ({
  key,
  statement: key,
  rationale: '',
  confidence: 'medium',
  conflict: false,
  citations: [],
  sourceRefs: [],
  grounded: false,
  ...patch,
})
const cite = (ref: string, verdict: 'verified' | 'removed' = 'verified') => ({ ref, verdict })

const advice = (sections: Partial<Record<Section, StoredClaim[]>>): StoredAdvice => ({
  schema: 'advice@2',
  summary: '요약',
  scopeNote: null,
  sections: Object.fromEntries(SECTIONS.map((s) => [s, sections[s] ?? []])) as Record<Section, StoredClaim[]>,
})

describe('tierOf (047 근거 등급)', () => {
  it('확인된 ADR·REV·CMP 인용이면 사내 기록, PRN·BSL이면 기준·원칙', () => {
    expect(tierOf(claim('a', { citations: [cite('BSL-TA-0001@v1 #2'), cite('ADR-0003@v1')] }))).toBe(
      'internal',
    )
    expect(tierOf(claim('b', { citations: [cite('PRN-AA-0001@v2')] }))).toBe('standard')
    expect(tierOf(claim('c', { basis: 'baseline' }))).toBe('standard')
  })

  it('지운 인용은 없는 것과 같다 — 사실·자료·일반 지식 순으로 내려간다', () => {
    expect(
      tierOf(claim('a', { citations: [cite('ADR-0003@v1', 'removed')], facts: ['최신 버전 4.1'] })),
    ).toBe('reference')
    expect(tierOf(claim('b', { sourceRefs: [{ attachmentId: 'f', page: 2 }] }))).toBe('material')
    expect(tierOf(claim('c'))).toBe('general')
  })
})

describe('applyGrounding (충족도·관심사 지도)', () => {
  it('사내 기록이 하나라도 있으면 grounded, 기준·공개 정보만이면 thin', () => {
    const grounded = applyGrounding(
      advice({ decisions: [claim('D-1', { citations: [cite('ADR-0001@v1')] })], risks: [claim('R-1')] }),
    )
    expect(grounded.coverage).toEqual({
      counts: { internal: 1, standard: 0, reference: 0, material: 0, general: 1 },
      level: 'grounded',
    })
    const thin = applyGrounding(advice({ technologies: [claim('T-1', { basis: 'baseline' })] }))
    expect(thin.coverage?.level).toBe('thin')
  })

  it('아무 근거도 없으면 none — 질문·가정·빈칸은 세지 않는다', () => {
    const none = applyGrounding(
      advice({
        risks: [claim('R-1', { sourceRefs: [{ attachmentId: 'f', page: 1 }] })],
        gaps: [claim('G-1', { concern: '인증' })],
        questions: [claim('Q-1')],
      }),
    )
    expect(none.coverage?.level).toBe('none')
    expect(none.coverage?.counts.general).toBe(0)
    expect(none.coverage?.counts.material).toBe(1)
  })

  it('주장이 하나도 없어도 none으로 답한다', () => {
    expect(applyGrounding(advice({})).coverage?.level).toBe('none')
  })

  it('관심사마다 가장 높은 등급과 빈칸 여부를 처음 나온 순서로 모은다', () => {
    const out = applyGrounding(
      advice({
        principles: [claim('P-1', { concern: '배치', citations: [cite('PRN-AA-0001@v1')] })],
        technologies: [claim('T-1', { concern: '배치', citations: [cite('ADR-0002@v1')] })],
        gaps: [claim('G-1', { concern: '인증' }), claim('G-2', { concern: '배치' })],
      }),
    )
    expect(out.concerns).toEqual([
      { name: '배치', tier: 'internal', claimKeys: ['P-1', 'T-1', 'G-2'], gap: true },
      { name: '인증', tier: 'general', claimKeys: ['G-1'], gap: true },
    ])
  })
})

describe('normalizeAdvice (advice@1 읽기)', () => {
  it('없는 구역을 비우고 등급·충족도를 채운다', () => {
    const legacy = {
      schema: 'advice@1',
      summary: '옛 권고',
      scopeNote: null,
      sections: {
        principles: [claim('P-1', { citations: [cite('PRN-AA-0001@v1')] })],
        technologies: [],
        decisions: [],
        similar: [],
        risks: [],
      },
    } as unknown as StoredAdvice
    const out = normalizeAdvice(legacy)
    expect(out.sections.gaps).toEqual([])
    expect(out.sections.principles[0]?.tier).toBe('standard')
    expect(out.coverage?.level).toBe('thin')
    expect(out.assumptionChecks).toEqual([])
  })
})

describe('experienceOf (047 해 본 유형인가)', () => {
  const adr = [cite('ADR-0001@v1')]
  it('관심사 대부분에 사내 기록이 있으면 familiar — 현행 시스템 관심사는 세지 않는다', () => {
    const out = experienceOf(
      applyGrounding(
        advice({
          current: [claim('C-1', { concern: '현행 시스템', basis: 'baseline' })],
          principles: [
            claim('P-1', { concern: '배치', citations: adr }),
            claim('P-2', { concern: '연계', citations: adr }),
          ],
          similar: [claim('S-1', { concern: '배치', citations: [cite('REV-0002@v1')] })],
          gaps: [claim('G-1', { concern: '인증' })],
        }),
      ),
    )
    expect(out).toEqual({ level: 'familiar', known: ['배치', '연계'], unknown: ['인증'], similar: 1 })
  })

  it('사내 기록이 있는 관심사가 적으면 partial, 하나도 없으면 new', () => {
    const partial = applyGrounding(
      advice({
        principles: [claim('P-1', { concern: '배치', citations: adr })],
        risks: [claim('R-1', { concern: '비전 AI' }), claim('R-2', { concern: '오프라인' })],
      }),
    )
    expect(experienceOf(partial).level).toBe('partial')
    const fresh = applyGrounding(
      advice({ principles: [claim('P-1', { concern: '비전 AI', citations: [cite('PRN-AA-0001@v1')] })] }),
    )
    expect(experienceOf(fresh)).toEqual({ level: 'new', known: [], unknown: ['비전 AI'], similar: 0 })
  })

  it('관심사가 없는 옛 권고는 사내 기록이 있는지로만 본다', () => {
    expect(
      experienceOf(applyGrounding(advice({ decisions: [claim('D-1', { citations: adr })] }))).level,
    ).toBe('partial')
    expect(experienceOf(applyGrounding(advice({}))).level).toBe('new')
  })
})
