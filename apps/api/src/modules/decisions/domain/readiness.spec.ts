import { describe, expect, it } from 'vitest'
import { adrReadiness, type AdrReadinessInput } from './readiness.js'
import { body } from './test-body.js'

const input = (overrides: Partial<AdrReadinessInput> = {}): AdrReadinessInput => ({
  title: '이벤트 스트리밍 도입',
  body: body(),
  groundsCount: 1,
  supersedes: [],
  conflicts: [],
  ...overrides,
})

describe('ADR 사전 검사 (004 FR-007·FR-008)', () => {
  it('다 채우면 문제가 없다', () => {
    expect(adrReadiness(input())).toEqual([])
  })

  it('제목·배경·대안 2개·결정이 없으면 막는다', () => {
    const problems = adrReadiness(
      input({ title: ' ', body: body({ context: '', options: body().options.slice(0, 1), decision: null }) }),
    )
    expect(problems[0]).toMatchObject({ type: 'incomplete', blocking: true })
    expect(problems[0]?.message).toContain('제목·배경·검토한 대안 2개 이상·결정')
  })

  it('지워진 대안을 결정으로 가리키면 결정이 없는 것으로 본다', () => {
    expect(adrReadiness(input({ body: body({ decision: { optionNo: 9, rationale: '' } }) }))[0]?.type).toBe(
      'incomplete',
    )
  })

  it('대체할 ADR이 승인 상태가 아니면 막고, 근거·관련 기술 없음과 기준선 어긋남은 경고만 한다', () => {
    const problems = adrReadiness(
      input({
        groundsCount: 0,
        body: body({ technologyIds: [] }),
        supersedes: [{ code: 'ADR-0003', approved: false }],
        conflicts: ['BSL-TA-0002@v1 #1'],
      }),
    )
    expect(problems.map((p) => [p.type, p.blocking])).toEqual([
      ['invalid-supersede', true],
      ['baseline-conflict', false],
      ['no-grounds', false],
      ['no-technologies', false],
    ])
  })
})
