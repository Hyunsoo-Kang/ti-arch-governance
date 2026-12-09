import { describe, expect, it } from 'vitest'
import {
  type Constraint,
  constraintLines,
  exceptionItemsOf,
  renderConstraints,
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
