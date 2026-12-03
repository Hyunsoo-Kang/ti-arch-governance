import { describe, expect, it } from 'vitest'
import { isCompletedStage, isRequestedStage, stageOf } from './stage.js'

const input = (status: string, selfSubmittedAt: Date | null = null, discardedAt: Date | null = null) => ({
  discardedAt,
  artifact: {
    latestVersionNo: 1,
    versions: [{ versionNo: 1, status, complianceVersion: { selfSubmittedAt } }],
  },
})

describe('stageOf', () => {
  it('폐기 시각이 있으면 폐기', () => {
    expect(stageOf(input('in_review', null, new Date()))).toBe('discarded')
  })

  it('작성 중은 자가 점검 제출 여부로 나눈다', () => {
    expect(stageOf(input('draft'))).toBe('draft')
    expect(stageOf(input('draft', new Date()))).toBe('self_submitted')
  })

  it.each([
    ['in_review', 'in_review'],
    ['approved', 'approved'],
    ['waived', 'waived'],
    ['rejected', 'rejected'],
    ['superseded', 'superseded'],
    ['deprecated', 'discarded'],
  ])('버전 상태 %s → 단계 %s', (status, stage) => {
    expect(stageOf(input(status))).toBe(stage)
  })

  it('최신 버전이 없으면 작성 중', () => {
    expect(stageOf({ discardedAt: null, artifact: { latestVersionNo: 2, versions: [] } })).toBe('draft')
  })
})

describe('isCompletedStage', () => {
  it('승인·면제·대체만 끝난 단계', () => {
    expect(['approved', 'waived', 'superseded'].every(isCompletedStage)).toBe(true)
    expect(['draft', 'self_submitted', 'in_review', 'rejected', 'discarded'].some(isCompletedStage)).toBe(
      false,
    )
  })
})

describe('isRequestedStage', () => {
  it('결재 요청 이후 단계만 참', () => {
    expect(isRequestedStage('in_review')).toBe(true)
    expect(isRequestedStage('superseded')).toBe(true)
    expect(isRequestedStage('self_submitted')).toBe(false)
    expect(isRequestedStage('discarded')).toBe(false)
  })
})
