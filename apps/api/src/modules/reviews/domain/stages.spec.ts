import { describe, expect, it } from 'vitest'
import { checkStageAssignment, checkTurn, currentStage, isFinalStage, type StagedReviewer } from './stages.js'

const stages = [
  { order: 1, name: 'TA 검토', area: 'TA' as const },
  { order: 2, name: '최종 승인', area: null },
]
const r = (
  userId: string,
  stage: number,
  decision: StagedReviewer['decision'] = 'pending',
): StagedReviewer => ({
  userId,
  stage,
  decision,
  removed: false,
})

describe('단계 결재 (ADR-0022)', () => {
  it('현재 단계는 결정 대기 중인 가장 작은 단계다', () => {
    expect(currentStage([r('a', 1), r('b', 2)])).toBe(1)
    expect(currentStage([r('a', 1, 'approved'), r('b', 2)])).toBe(2)
    expect(currentStage([r('a', 1, 'approved'), r('b', 2, 'approved')])).toBeNull()
  })

  it('뒤 단계 결재자는 앞 단계가 끝나기 전에 결정할 수 없다', () => {
    const reviewers = [r('a', 1), r('b', 2)]
    expect(() => checkTurn(reviewers, 'b')).toThrow(expect.objectContaining({ code: 'not-your-turn' }))
    expect(checkTurn(reviewers, 'a').stage).toBe(1)
    expect(() => checkTurn(reviewers, 'x')).toThrow(expect.objectContaining({ code: 'forbidden' }))
  })

  it('단계마다 정확히 1명, 한 사람은 한 단계만', () => {
    expect(() =>
      checkStageAssignment(stages, [
        { order: 1, userId: 'a' },
        { order: 2, userId: 'b' },
      ]),
    ).not.toThrow()
    expect(() => checkStageAssignment(stages, [{ order: 1, userId: 'a' }])).toThrow(
      expect.objectContaining({ code: 'stage-unfilled' }),
    )
    expect(() =>
      checkStageAssignment(stages, [
        { order: 1, userId: 'a' },
        { order: 2, userId: 'a' },
      ]),
    ).toThrow(expect.objectContaining({ code: 'stage-reviewer-invalid' }))
    expect(() =>
      checkStageAssignment(stages, [
        { order: 1, userId: 'a' },
        { order: 2, userId: 'b' },
        { order: 3, userId: 'c' },
      ]),
    ).toThrow(expect.objectContaining({ code: 'stage-reviewer-invalid' }))
  })

  it('마지막 단계를 알아본다', () => {
    const reviewers = [r('a', 1), r('b', 2)]
    expect(isFinalStage(reviewers, 2)).toBe(true)
    expect(isFinalStage(reviewers, 1)).toBe(false)
  })
})
