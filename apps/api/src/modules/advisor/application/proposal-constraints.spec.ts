import { describe, expect, it } from 'vitest'
import {
  type Constraint,
  constraintLines,
  exceptionItemsOf,
  renderConstraints,
  renderResponses,
  responseInputOf,
} from './proposal-constraints.js'

const constraint = (citation: string, tier: Constraint['tier'], line = 'x'.repeat(50)): Constraint => ({
  citation,
  type: 'PRN',
  tier,
  title: citation,
  lines: [line],
  citable: [citation],
  exceptionItems: [],
})

describe('제안 제약 목록 (054 명세 4)', () => {
  it('원칙은 진술·이렇게·하지 않는다로', () => {
    expect(
      constraintLines({
        type: 'PRN',
        content: {
          summary: '요약',
          body: { statement: '클라우드로 전환한다', dos: ['파동 전환'], donts: ['Lift & Shift'] },
        },
      }),
    ).toEqual(['클라우드로 전환한다', '이렇게 한다: 파동 전환', '하지 않는다: Lift & Shift'])
  })

  it('기준선은 금지·퇴출 항목을 인용째, 표준은 한 줄로', () => {
    const lines = constraintLines({
      type: 'BSL',
      content: {
        items: [
          { citation: 'BSL-TA-0001@v1 #1', technology: 'Active-X', level: 'prohibited' },
          {
            citation: 'BSL-TA-0001@v1 #2',
            technology: 'JDK',
            level: 'sunset',
            versions: '≤ 8',
            sunsetOn: '2027-06-30',
          },
          { citation: 'BSL-TA-0001@v1 #3', technology: 'Kubernetes', level: 'standard' },
        ],
      },
    })
    expect(lines).toEqual([
      '금지: Active-X ⟦BSL-TA-0001@v1 #1⟧',
      '퇴출 예정: JDK ≤ 8 (기한 2027-06-30) ⟦BSL-TA-0001@v1 #2⟧',
      '표준: Kubernetes',
    ])
  })

  it('ADR은 고른 대안과 예외', () => {
    const digest = {
      type: 'ADR',
      content: {
        body: {
          options: [
            { no: 1, name: '컨테이너 전환' },
            { no: 2, name: 'VM 유지' },
          ],
          decision: { optionNo: 1, rationale: '확장성' },
          exception: { reason: '이행 기간 Active-X 허용', conflicts: [{ citation: 'BSL-TA-0001@v1 #1' }] },
        },
      },
    }
    expect(constraintLines(digest)).toEqual([
      '결정: 컨테이너 전환 — 확장성',
      '기준선 예외: 이행 기간 Active-X 허용',
    ])
    expect(exceptionItemsOf(digest)).toEqual(['BSL-TA-0001@v1 #1'])
  })

  it('고객사 → 부문 → 공통 순, 넘치면 뒤 계층부터 뺀다', () => {
    const out = renderConstraints(
      [
        constraint('PRN-TA-0003@v1', 'common'),
        constraint('PRN-TA-0001@v1', 'client'),
        constraint('PRN-TA-0002@v1', 'division'),
      ],
      180,
    )
    expect(out.kept.map((c) => c.tier)).toEqual(['client', 'division'])
    expect(out.dropped).toBe(1)
    expect(out.text.indexOf('## 고객사')).toBeLessThan(out.text.indexOf('## 부문'))
    expect(out.text).not.toContain('전사 공통')
  })
})

describe('대응 전략(061)', () => {
  const digest = (response: unknown) => ({
    type: 'PRN' as const,
    content: { summary: '', body: { statement: '전환한다', response } },
  })
  const full = {
    goal: '오픈일 역산 Wave 전환',
    strategies: [{ title: '일정 중심 전환', detail: '오픈일에서 거꾸로 계획' }],
    tasks: [{ title: '분석·설계', detail: '' }],
    risks: [{ risk: '동시 진행 부하', mitigation: 'Wave별 전담팀' }],
  }
  const meta = {
    citation: 'PRN-TA-0001@v1',
    title: '[REQ-INF-001] 오픈일정 전환',
    tier: 'client' as const,
  }

  it('고객사 요구사항 원칙에 대응 전략이 있을 때만 읽는다', () => {
    expect(responseInputOf(digest(full), meta)).toMatchObject({
      requirementId: 'REQ-INF-001',
      title: '오픈일정 전환',
      citation: 'PRN-TA-0001@v1',
      goal: '오픈일 역산 Wave 전환',
    })
    expect(responseInputOf(digest(full), { ...meta, tier: 'division' })).toBeNull()
    expect(responseInputOf(digest(full), { ...meta, title: '오픈일정 전환' })).toBeNull()
    expect(responseInputOf(digest(undefined), meta)).toBeNull()
    expect(responseInputOf(digest({ goal: '', strategies: [], tasks: [], risks: [] }), meta)).toBeNull()
  })

  it('블록: 요구사항마다 목표·전략·Task·위험과 대응, 원칙 인용', () => {
    const input = responseInputOf(digest(full), meta)
    if (!input) throw new Error('읽지 못함')
    const { text, kept, dropped } = renderResponses([input])
    expect(text).toContain('<responses>')
    expect(text).toContain('## REQ-INF-001 오픈일정 전환 ⟦PRN-TA-0001@v1⟧')
    expect(text).toContain('- 전략: 일정 중심 전환: 오픈일에서 거꾸로 계획')
    expect(text).toContain('- Task: 분석·설계')
    expect(text).toContain('- 위험: 동시 진행 부하 → 대응: Wave별 전담팀')
    expect([kept.length, dropped]).toEqual([1, 0])
    expect(renderResponses([]).text).toBe('')
  })

  it('요구사항마다 자르고, 전체 상한을 넘으면 뒤의 것을 뺀다', () => {
    const input = responseInputOf(digest({ ...full, goal: 'g'.repeat(300) }), meta)
    if (!input) throw new Error('읽지 못함')
    const one = renderResponses([input], { each: 100, total: 1000 })
    expect(one.text.split('\n')[1]?.length).toBeLessThanOrEqual(101)
    const many = renderResponses([input, input, input], { each: 100, total: 250 })
    expect([many.kept.length, many.dropped]).toEqual([2, 1])
  })
})
