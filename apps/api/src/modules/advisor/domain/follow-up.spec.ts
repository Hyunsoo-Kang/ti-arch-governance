import { describe, expect, it } from 'vitest'
import type { StoredAdvice, StoredClaim } from './advice.js'
import { adrStateOf, type FollowUpAdr, followUpOf } from './follow-up.js'

const claim = (key: string, patch: Partial<StoredClaim> = {}) =>
  ({ key, statement: `${key} 문장`, ...patch }) as StoredClaim
const advice = (sections: Partial<StoredAdvice['sections']>) =>
  ({ sections: { technologies: [], directions: [], gaps: [], risks: [], ...sections } }) as unknown as Pick<
    StoredAdvice,
    'sections'
  >
const adr = (code: string, state: FollowUpAdr['state']): FollowUpAdr => ({
  code,
  title: `${code} 제목`,
  versionNo: 1,
  state,
})

describe('followUpOf (050 권고 이후 추적)', () => {
  it('기술 판정·제안 방향·정해야 할 것만 추적하고, 이어진 ADR이 없으면 열림', () => {
    const result = followUpOf(
      advice({
        technologies: [claim('T-1')],
        directions: [claim('O-1')],
        gaps: [claim('G-1')],
        risks: [claim('R-1')],
      }),
      [],
    )
    expect(result.items.map((i) => [i.key, i.state])).toEqual([
      ['T-1', 'open'],
      ['O-1', 'open'],
      ['G-1', 'open'],
    ])
    expect(result.counts).toEqual({ open: 3, drafting: 0, in_review: 0, decided: 0 })
  })

  it('권고에서 만든 ADR의 상태를 옮긴 항목에 붙이고, 가장 앞선 상태를 쓴다', () => {
    const result = followUpOf(advice({ gaps: [claim('G-1'), claim('G-2'), claim('G-3')] }), [
      { claimKeys: ['G-1', 'G-2'], adr: adr('ADR-1', 'in_review') },
      { claimKeys: ['G-2'], adr: adr('ADR-2', 'decided') },
      { claimKeys: ['G-3'], adr: adr('ADR-3', 'dropped') },
    ])
    expect(result.items.map((i) => [i.key, i.state, i.adrs.map((a) => a.code)])).toEqual([
      ['G-1', 'in_review', ['ADR-1']],
      ['G-2', 'decided', ['ADR-2', 'ADR-1']],
      // 반려·대체된 ADR만 있으면 다시 열림 — 하지만 무엇이 있었는지는 보인다
      ['G-3', 'open', ['ADR-3']],
    ])
  })

  it('같은 프로젝트에서 같은 기술을 결정한 ADR은 기술 판정에 이어 준다(결정된 것만, 기술 id로만)', () => {
    const byTech = new Map([
      ['java', [adr('ADR-9', 'decided'), adr('ADR-8', 'drafting')]],
      ['pg', [adr('ADR-7', 'decided')]],
    ])
    const result = followUpOf(
      advice({
        technologies: [
          claim('T-1', { technology: { id: 'java', name: 'Java' } }),
          claim('T-2', { technology: { id: null, name: 'PostgreSQL' } }),
        ],
      }),
      [],
      byTech,
    )
    expect(result.items.map((i) => [i.key, i.state, i.adrs.map((a) => `${a.code}:${a.via}`)])).toEqual([
      ['T-1', 'decided', ['ADR-9:technology']],
      ['T-2', 'open', []],
    ])
  })
})

describe('adrStateOf', () => {
  it('승인 버전이 있으면 결정, 대체되면 빠짐, 아니면 최신 버전 상태', () => {
    expect(adrStateOf({ approved: true, superseded: false, latestStatus: 'draft' })).toBe('decided')
    expect(adrStateOf({ approved: true, superseded: true, latestStatus: 'approved' })).toBe('dropped')
    expect(adrStateOf({ approved: false, superseded: false, latestStatus: 'in_review' })).toBe('in_review')
    expect(adrStateOf({ approved: false, superseded: false, latestStatus: 'draft' })).toBe('drafting')
    expect(adrStateOf({ approved: false, superseded: false, latestStatus: 'rejected' })).toBe('dropped')
  })
})
