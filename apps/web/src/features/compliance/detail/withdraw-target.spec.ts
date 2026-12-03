import { describe, expect, it } from 'vitest'
import { withdrawReturnStage } from './withdraw-target'

describe('withdrawReturnStage', () => {
  it('자가 점검 담당이 있으면 제출된 자가 점검이 남아 판정 중으로 돌아간다', () => {
    expect(withdrawReturnStage({ hasSelfChecker: true })).toBe('judging')
  })

  it('자가 점검 담당이 없으면 작성 중으로 돌아간다', () => {
    expect(withdrawReturnStage({ hasSelfChecker: false })).toBe('draft')
  })
})
