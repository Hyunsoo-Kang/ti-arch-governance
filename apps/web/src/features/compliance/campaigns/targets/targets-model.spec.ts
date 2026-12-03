import { describe, expect, it } from 'vitest'
import { pendingRows, signature, targetInput } from './targets-model'

const target = (systemId: string, assessmentCode: string | null, assessorId = 'a1') =>
  ({ systemId, assessmentCode, assessorId, selfCheckerId: null }) as never

describe('회차 대상 편집 규칙', () => {
  it('서명은 순서와 무관하다', () => {
    const a = { systemId: 'S2', assessorId: 'x', selfCheckerId: null }
    const b = { systemId: 'S1', assessorId: 'y', selfCheckerId: 'z' }
    expect(signature([a, b])).toBe(signature([b, a]))
  })

  it('진행 중이면 새 대상과 평가 전 담당이 바뀐 대상만 남긴다', () => {
    const targetOf = new Map([
      ['S1', target('S1', 'CMP-1')],
      ['S2', target('S2', null)],
      ['S3', target('S3', null)],
    ])
    const rows = [
      { systemId: 'S1', selected: true, assessorId: 'b', selfCheckerId: null },
      { systemId: 'S2', selected: true, assessorId: 'b', selfCheckerId: null },
      { systemId: 'S3', selected: true, assessorId: 'a1', selfCheckerId: null },
      { systemId: 'S4', selected: true, assessorId: 'c', selfCheckerId: null },
    ]
    expect(pendingRows(false, rows, targetOf).map((r) => r.systemId)).toEqual(['S2', 'S4'])
    expect(pendingRows(true, rows, targetOf)).toHaveLength(4)
  })

  it('담당이 없으면 빈 문자열로 보낸다', () => {
    expect(targetInput([{ systemId: 'S1', selected: true, assessorId: null, selfCheckerId: null }])).toEqual([
      { systemId: 'S1', assessorId: '', selfCheckerId: null },
    ])
  })
})
