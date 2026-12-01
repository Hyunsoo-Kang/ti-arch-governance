import { describe, expect, it } from 'vitest'
import {
  checkTemplateName,
  checkThreshold,
  groundRefSchema,
  numberItems,
  numberStages,
  PASS_THRESHOLD_DEFAULT,
} from './templates.js'

const item = (over: Record<string, unknown> = {}) => ({
  question: '로그를 중앙에 모으는가',
  required: true,
  evidenceRequired: false,
  ...over,
})

describe('평가표 (data-model ComplianceTemplate·ComplianceTemplateVersion·ComplianceApprovalLineVersion)', () => {
  it('ComplianceTemplate.nextItemNo: 새 항목은 K-n 다음 번호를 받고, 지운 번호는 다시 쓰지 않는다', () => {
    const first = numberItems([item(), item()], [], 1)
    expect(first.items.map((i) => i.no)).toEqual([1, 2])
    expect(first.nextItemNo).toBe(3)
    const second = numberItems([item({ no: 2 }), item()], [1, 2], first.nextItemNo)
    expect(second.items.map((i) => i.no)).toEqual([2, 3])
    expect(second.nextItemNo).toBe(4)
  })

  it('ComplianceTemplateVersion.items: 1~50개, 알 수 없는·중복 번호는 거부', () => {
    expect(() => numberItems([], [], 1)).toThrow()
    expect(() =>
      numberItems(
        Array.from({ length: 51 }, () => item()),
        [],
        1,
      ),
    ).toThrow()
    expect(() => numberItems([item({ no: 9 })], [1], 2)).toThrow()
    expect(() => numberItems([item({ no: 1 }), item({ no: 1 })], [1], 2)).toThrow()
    expect(() => numberItems([item({ question: '' })], [], 1)).toThrow()
  })

  it('근거: 원칙은 항목 번호가 없고, 기준선은 항목 번호를 선택한다', () => {
    expect(groundRefSchema.safeParse({ code: 'PRN-0001', versionNo: 1 }).success).toBe(true)
    expect(groundRefSchema.safeParse({ code: 'PRN-0001', versionNo: 1, itemNo: 2 }).success).toBe(false)
    expect(groundRefSchema.safeParse({ code: 'BSL-TA-0003', versionNo: 2, itemNo: 7 }).success).toBe(true)
    expect(groundRefSchema.safeParse({ code: 'BSL-TA-0003', versionNo: 2 }).success).toBe(true)
    expect(groundRefSchema.safeParse({ code: 'ADR-0001', versionNo: 1 }).success).toBe(false)
    expect(() =>
      numberItems([item({ grounds: [{ code: 'PRN-0001', versionNo: 1, itemNo: 1 }] })], [], 1),
    ).toThrow()
  })

  it('ComplianceTemplateVersion.passThreshold: 기본 900, 500~1000', () => {
    expect(checkThreshold(undefined)).toBe(PASS_THRESHOLD_DEFAULT)
    expect(checkThreshold(500)).toBe(500)
    expect(checkThreshold(1000)).toBe(1000)
    expect(() => checkThreshold(499)).toThrow()
    expect(() => checkThreshold(1001)).toThrow()
    expect(() => checkThreshold(900.5)).toThrow()
  })

  it('ComplianceApprovalLineVersion.stages: 1~5단계, order는 1..n', () => {
    const stages = numberStages([
      { name: 'TA 검토', area: 'TA' },
      { name: '최종 승인', area: null },
    ])
    expect(stages.map((s) => s.order)).toEqual([1, 2])
    expect(() => numberStages([])).toThrow()
    expect(() => numberStages(Array.from({ length: 6 }, () => ({ name: 'x', area: null })))).toThrow()
  })

  it('ComplianceTemplate.name: 1~60자', () => {
    expect(checkTemplateName('  정기 점검 ')).toBe('정기 점검')
    expect(() => checkTemplateName(' ')).toThrow()
    expect(() => checkTemplateName('x'.repeat(61))).toThrow()
  })
})
