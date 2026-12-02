import { describe, expect, it } from 'vitest'
import { arrivals, domainOf, slaOf, toQueue, type WorkItemLike } from './work-buckets'

// 2026-12-02 10:00 KST
const NOW = Date.parse('2026-12-02T01:00:00Z')

function item(patch: Partial<WorkItemLike>): WorkItemLike {
  return {
    id: patch.id ?? Math.random().toString(36),
    kind: 'principle_review',
    reason: '검토',
    source: null,
    link: null,
    dueAt: null,
    createdAt: '2026-12-02T00:30:00Z',
    ...patch,
  }
}

describe('slaOf', () => {
  it('기한이 지나면 넘긴 날수를, 오늘 안이면 today를, 남았으면 D-n을 KST 달력으로 센다', () => {
    expect(slaOf(item({ dueAt: '2026-11-29T15:00:00Z' }), NOW)).toEqual({ kind: 'late', days: 2 })
    expect(slaOf(item({ dueAt: '2026-12-02T00:00:00Z' }), NOW)).toEqual({ kind: 'late', days: 1 })
    expect(slaOf(item({ dueAt: '2026-12-02T14:59:00Z' }), NOW)).toEqual({ kind: 'today' })
    expect(slaOf(item({ dueAt: '2026-12-02T15:00:00Z' }), NOW)).toEqual({ kind: 'due', days: 1 })
  })
  it('기한이 없으면 받은 뒤 기다린 날수', () => {
    expect(slaOf(item({ createdAt: '2026-12-01T16:00:00Z' }), NOW)).toEqual({ kind: 'new' })
    expect(slaOf(item({ createdAt: '2026-11-28T01:00:00Z' }), NOW)).toEqual({ kind: 'waiting', days: 4 })
  })
})

describe('toQueue', () => {
  it('넘김 → 임박 → 내 차례 → 참고 순으로 묶고 같은 대상의 배정·임박은 하나만 남긴다', () => {
    const rows = toQueue(
      [
        item({ id: 'info', kind: 'adr_approved' }),
        item({ id: 'turn', kind: 'rev_stage_turn' }),
        item({ id: 'assigned', kind: 'rev_finding_assigned', link: '/reviews/REV-1#f1' }),
        item({
          id: 'due',
          kind: 'rev_finding_due',
          link: '/reviews/REV-1#f1',
          dueAt: '2026-12-04T00:00:00Z',
        }),
        item({ id: 'late', kind: 'cmp_action_due', dueAt: '2026-11-30T00:00:00Z' }),
      ],
      NOW,
    )
    expect(rows.map((r) => [r.id, r.bucket])).toEqual([
      ['late', 'overdue'],
      ['due', 'soon'],
      ['turn', 'turn'],
      ['info', 'watch'],
    ])
    expect(rows[0]?.tone).toBe('late')
  })
})

describe('domainOf', () => {
  it('출처 코드가 있으면 그것을, 없으면 종류 접두어를 쓴다', () => {
    expect(domainOf({ kind: 'needs_review', source: 'BSL-0003@v2' })).toBe('BSL')
    expect(domainOf({ kind: 'cmp_assigned', source: null })).toBe('CMP')
    expect(domainOf({ kind: 'role_request', source: null })).toBe('SYS')
  })
})

describe('arrivals', () => {
  it('최근 n일 날마다 들어온 수를 오래된 날부터 센다', () => {
    const counts = arrivals(
      [
        { createdAt: '2026-12-02T00:00:00Z' },
        { createdAt: '2026-12-01T03:00:00Z' },
        { createdAt: '2026-12-01T04:00:00Z' },
        { createdAt: '2026-10-01T00:00:00Z' },
      ],
      NOW,
      3,
    )
    expect(counts).toEqual([0, 2, 1])
  })
})
