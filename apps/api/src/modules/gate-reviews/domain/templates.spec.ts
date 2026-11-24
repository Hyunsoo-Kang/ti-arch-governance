import { describe, expect, it } from 'vitest'
import { checkGateName, numberItems, numberStages } from './templates.js'

const item = (question: string, no?: number) => ({ no, question, required: true, evidenceRequired: false })

describe('게이트·템플릿 (data-model ReviewGate, ReviewChecklistVersion, ReviewApprovalLineVersion)', () => {
  it('새 항목에는 다음 번호를 주고, 기존 번호는 유지한다', () => {
    const first = numberItems([item('a'), item('b')], [], 1)
    expect(first.items.map((i) => i.no)).toEqual([1, 2])
    expect(first.nextItemNo).toBe(3)
    const second = numberItems([item('b', 2), item('c')], [1, 2], first.nextItemNo)
    expect(second.items.map((i) => i.no)).toEqual([2, 3])
  })

  it('지운 번호는 다시 쓰지 않고, 이전 버전에 없던 번호나 중복 번호는 거부한다', () => {
    expect(numberItems([item('c')], [1, 2], 3).items[0]?.no).toBe(3)
    expect(() => numberItems([item('x', 9)], [1, 2], 3)).toThrow()
    expect(() => numberItems([item('x', 1), item('y', 1)], [1, 2], 3)).toThrow()
  })

  it('항목은 1~50개, 질문은 비어 있을 수 없다', () => {
    expect(() => numberItems([], [], 1)).toThrow()
    expect(() =>
      numberItems(
        Array.from({ length: 51 }, (_, i) => item(`q${i}`)),
        [],
        1,
      ),
    ).toThrow()
    expect(() => numberItems([item('  ')], [], 1)).toThrow()
  })

  it('결재선은 1~5단계, 순서는 1..n', () => {
    expect(
      numberStages([
        { name: 'TA 검토', area: 'TA' },
        { name: '최종', area: null },
      ]).map((s) => s.order),
    ).toEqual([1, 2])
    expect(() => numberStages([])).toThrow()
    expect(() => numberStages(Array.from({ length: 6 }, () => ({ name: 's', area: null })))).toThrow()
  })

  it('게이트 이름은 1~40자', () => {
    expect(checkGateName('  설계 ')).toBe('설계')
    expect(() => checkGateName(' ')).toThrow()
    expect(() => checkGateName('x'.repeat(41))).toThrow()
  })
})
