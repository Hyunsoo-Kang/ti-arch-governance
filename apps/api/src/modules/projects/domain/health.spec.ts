import { describe, expect, it } from 'vitest'
import { computeHealth, type HealthInput } from './health.js'

const base: HealthInput = {
  today: '2027-03-10',
  active: true,
  endsOn: '2027-12-31',
  gates: [],
  technologies: [],
  adrs: [],
  assessments: [],
  actions: [],
  findings: [],
  exceptions: [],
}

describe('프로젝트 건강(spec FR-005)', () => {
  it('신호가 없으면 양호', () => {
    expect(computeHealth(base)).toEqual({ level: 'ok', signals: [] })
  })

  it('기한 지난 게이트는 위험, 14일 안 게이트는 주의, 통과한 게이트는 세지 않는다', () => {
    const { level, signals } = computeHealth({
      ...base,
      gates: [
        { name: '착수', state: 'passed', dueOn: '2027-01-01' },
        { name: '설계', state: 'in_review', dueOn: '2027-03-01' },
        { name: '오픈 전', state: 'upcoming', dueOn: '2027-03-20' },
      ],
    })
    expect(level).toBe('risk')
    expect(signals).toEqual([
      { key: 'gate_overdue', level: 'risk', count: 1, refs: ['설계'] },
      { key: 'gate_due_soon', level: 'watch', count: 1, refs: ['오픈 전'] },
    ])
  })

  it('금지·퇴출일 지난 기술은 위험, 90일 안 퇴출은 주의, 기준 없는 기술은 무시', () => {
    const { signals } = computeHealth({
      ...base,
      technologies: [
        { name: 'Struts 1', level: 'prohibited', sunsetOn: null },
        { name: 'CentOS 7', level: 'sunset', sunsetOn: '2027-01-01' },
        { name: 'Java 11', level: 'sunset', sunsetOn: '2027-05-01' },
        { name: 'Java 8', level: 'sunset', sunsetOn: '2028-01-01' },
        { name: 'Kafka', level: null, sunsetOn: null },
      ],
    })
    expect(signals.map((s) => [s.key, s.refs])).toEqual([
      ['prohibited_tech', ['Struts 1']],
      ['sunset_passed', ['CentOS 7']],
      ['sunset_soon', ['Java 11']],
    ])
  })

  it('주의만 있으면 주의: 재검토 필요 ADR(현행만)·지난 리뷰 지적·만료 임박 예외·미준수 항목·기간 초과', () => {
    const { level, signals } = computeHealth({
      ...base,
      endsOn: '2027-03-01',
      adrs: [
        { code: 'ADR-0002', needsReview: true, current: false },
        { code: 'ADR-0003', needsReview: true, current: true },
      ],
      findings: [
        { ref: 'REV-0001 #1', open: true, dueOn: '2027-03-01' },
        { ref: 'REV-0001 #2', open: false, dueOn: '2027-03-01' },
      ],
      exceptions: [
        { ref: 'CMP-0001 A1', expiresOn: '2027-03-30', expired: false },
        { ref: 'CMP-0001 A2', expiresOn: '2027-01-01', expired: true },
      ],
      assessments: [{ code: 'CMP-0001', grade: 'partial', noncompliantItems: 2 }],
    })
    expect(level).toBe('watch')
    expect(signals.map((s) => s.key)).toEqual([
      'adr_needs_review',
      'finding_overdue',
      'exception_expiring',
      'noncompliant_items',
      'period_overrun',
    ])
    expect(signals.find((s) => s.key === 'adr_needs_review')?.refs).toEqual(['ADR-0003'])
  })

  it('미준수 등급 평가·기한 지난 시정 조치는 위험', () => {
    const { level, signals } = computeHealth({
      ...base,
      assessments: [{ code: 'CMP-0002', grade: 'noncompliant', noncompliantItems: 4 }],
      actions: [
        { ref: 'CMP-0002 #1', open: true, dueOn: '2027-03-09' },
        { ref: 'CMP-0002 #2', open: true, dueOn: '2027-03-10' },
      ],
    })
    expect(level).toBe('risk')
    expect(signals).toEqual([
      { key: 'action_overdue', level: 'risk', count: 1, refs: ['CMP-0002 #1'] },
      { key: 'noncompliant_assessment', level: 'risk', count: 1, refs: ['CMP-0002'] },
    ])
  })

  it('종료된 프로젝트는 게이트·기간 신호를 내지 않는다', () => {
    const { level } = computeHealth({
      ...base,
      active: false,
      endsOn: '2027-01-01',
      gates: [{ name: '설계', state: 'upcoming', dueOn: '2027-01-01' }],
    })
    expect(level).toBe('ok')
  })
})
