import { describe, expect, it } from 'vitest'
import { activeReviewerIds, isFinalTurn, isStaged, stagedStateOf, stateOf } from './request-state.js'
import type { ReviewerRow, ReviewRequestRow } from './review.repository.js'

const at = new Date('2026-11-20T00:00:00Z')
const reviewer = (userId: string, over: Partial<ReviewerRow> = {}): ReviewerRow => ({
  userId,
  stage: null,
  decision: 'pending',
  comment: null,
  decidedAt: null,
  addedBy: 'requester',
  removedAt: null,
  ...over,
})
const request = (reviewers: ReviewerRow[]): ReviewRequestRow => ({
  id: 'r1',
  versionId: 'v1',
  kind: 'approve',
  status: 'open',
  reason: null,
  replacementArtifactId: null,
  requestedBy: 'requester',
  requestedAt: at,
  closedAt: null,
  reviewers,
})

describe('request-state', () => {
  it('빠진 검토자는 removed로 표시하고 활성 목록에서 뺀다', () => {
    const r = request([reviewer('a'), reviewer('b', { removedAt: at })])
    expect(stateOf(r).map((s) => s.removed)).toEqual([false, true])
    expect(activeReviewerIds(r)).toEqual(['a'])
  })

  it('단계가 있는 검토자가 있으면 단계 방식', () => {
    const r = request([reviewer('a', { stage: 1 }), reviewer('b')])
    expect(isStaged(r)).toBe(true)
    expect(stagedStateOf(r)).toEqual([{ userId: 'a', stage: 1, decision: 'pending', removed: false }])
    expect(isStaged(request([reviewer('a')]))).toBe(false)
  })
})

describe('isFinalTurn', () => {
  const line = request([reviewer('a', { stage: 1 }), reviewer('b', { stage: 2 })])

  it('마지막 단계라도 앞 단계가 남았으면 결정과 같은 오류(not-your-turn)로 막는다', () => {
    expect(() => isFinalTurn(line, 'b')).toThrow('앞 단계 결재 대기 중')
  })

  it('앞 단계가 끝나면 마지막 단계 결재자의 차례', () => {
    const done = request([
      reviewer('a', { stage: 1, decision: 'approved', decidedAt: at }),
      reviewer('b', { stage: 2 }),
    ])
    expect(isFinalTurn(done, 'b')).toBe(true)
    expect(isFinalTurn(line, 'a')).toBe(false)
  })

  it('단계 없는(전원 승인) 요청은 단계 차례가 없다', () => {
    expect(isFinalTurn(request([reviewer('a')]), 'a')).toBe(false)
  })
})
