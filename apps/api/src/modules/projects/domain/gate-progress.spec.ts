import { describe, expect, it } from 'vitest'
import { gateProgress, gateState, nextGate } from './gate-progress.js'
import { periodProgress } from './dates.js'

describe('게이트 진행(spec FR-004)', () => {
  it('리뷰 없으면 예정, 모두 승인이면 통과, 덜 나아간 리뷰를 따른다', () => {
    expect(gateState([])).toBe('upcoming')
    expect(gateState([{ gateId: 'g', status: 'approved', approved: true }])).toBe('passed')
    expect(
      gateState([
        { gateId: 'g', status: 'approved', approved: true },
        { gateId: 'g', status: 'in_review', approved: false },
      ]),
    ).toBe('in_review')
    expect(
      gateState([
        { gateId: 'g', status: 'draft', approved: false },
        { gateId: 'g', status: 'in_review', approved: false },
      ]),
    ).toBe('draft')
    expect(gateState([{ gateId: 'g', status: 'rejected', approved: false }])).toBe('rejected')
    // 새 버전 작성 중이어도 승인본이 있으면 그 시스템은 통과한 것으로 본다
    expect(gateState([{ gateId: 'g', status: 'draft', approved: true }])).toBe('passed')
  })

  it('순서대로 정렬하고 계획 기한으로 기한 초과·남은 일수를 낸다', () => {
    const gates = [
      { id: 'b', name: '설계', sortOrder: 2, skippable: false },
      { id: 'a', name: '착수', sortOrder: 1, skippable: false },
      { id: 'c', name: '오픈 전', sortOrder: 3, skippable: false },
    ]
    const result = gateProgress(
      gates,
      [{ gateId: 'a', status: 'approved', approved: true }],
      new Map([
        ['a', '2027-01-10'],
        ['b', '2027-03-01'],
        ['c', '2027-06-01'],
      ]),
      '2027-03-10',
    )
    expect(result.map((g) => [g.name, g.state, g.overdue, g.daysLeft])).toEqual([
      ['착수', 'passed', false, null],
      ['설계', 'upcoming', true, -9],
      ['오픈 전', 'upcoming', false, 83],
    ])
    expect(nextGate(result)?.name).toBe('설계')
    // 앞 게이트에 계획이 없으면 계획 기한이 있는 게이트가 다음 게이트다
    expect(nextGate(gateProgress(gates, [], new Map([['c', '2027-03-15']]), '2027-03-10'))?.name).toBe(
      '오픈 전',
    )
    expect(nextGate(gateProgress(gates, [], new Map(), '2027-03-10'))?.name).toBe('착수')
  })

  it('기간 진척: 지난 비율·남은 일수·초과', () => {
    expect(
      periodProgress({ startsOn: '2027-01-01', endsOn: '2027-01-11', active: true }, '2027-01-06'),
    ).toEqual({ elapsedPct: 50, daysLeft: 5, overrun: false })
    expect(periodProgress({ startsOn: null, endsOn: '2027-01-01', active: true }, '2027-01-06')).toEqual({
      elapsedPct: null,
      daysLeft: -5,
      overrun: true,
    })
    expect(periodProgress({ startsOn: '2027-01-01', endsOn: null, active: true }, '2026-12-01')).toEqual({
      elapsedPct: null,
      daysLeft: null,
      overrun: false,
    })
  })
})
