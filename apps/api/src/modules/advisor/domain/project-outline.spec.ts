import { DEFAULT_OUTLINE, outlineNumbers } from '@tig/rules'
import { describe, expect, it } from 'vitest'
import { checkOutlineRows, cleanOutlineDraft, type OutlineRow } from './project-outline.js'

const row = (id: string, level: number, principles: string[] = []): OutlineRow => ({
  id,
  level,
  title: id,
  gist: '',
  fromRfp: false,
  principles,
})
const known = new Set(['PRN-TA-0001', 'PRN-TA-0002'])

describe('제안서 목차 (072)', () => {
  it('번호: 단계가 올라가면 아래 단계는 1부터 다시 센다', () => {
    expect(outlineNumbers([1, 2, 3, 3, 2, 1, 2].map((level) => ({ level })))).toEqual([
      '1',
      '1.1',
      '1.1.1',
      '1.1.2',
      '1.2',
      '2',
      '2.1',
    ])
  })

  it('기본 목차는 저장 규칙을 지킨다', () => {
    const rows = DEFAULT_OUTLINE.map((r, i) => ({ ...row(`r${i}`, r.level), title: r.title }))
    expect(checkOutlineRows(rows, new Set())).toHaveLength(DEFAULT_OUTLINE.length)
  })

  it('건너뛴 단계, 겹친 줄, 모르는 원칙을 거부하고 원칙 중복은 하나로 줄인다', () => {
    expect(() => checkOutlineRows([row('a', 2)], known)).toThrow()
    expect(() => checkOutlineRows([row('a', 1), row('b', 3)], known)).toThrow()
    expect(() => checkOutlineRows([row('a', 1), row('a', 1)], known)).toThrow()
    expect(() => checkOutlineRows([row('a', 1, ['PRN-TA-0009'])], known)).toThrow()
    expect(checkOutlineRows([row('a', 1, ['PRN-TA-0001', 'PRN-TA-0001'])], known)[0]?.principles).toEqual([
      'PRN-TA-0001',
    ])
  })

  it('AI 초안: 없는 원칙을 버리고 단계를 당기며, 문서가 없으면 RFP 목차라고 하지 않는다', () => {
    const raw = {
      tocFound: true,
      rows: [
        { level: 2, title: '개요', gist: '', fromRfp: true, principles: [] },
        { level: 3, title: '구축', gist: '', fromRfp: false, principles: ['PRN-TA-0001', 'PRN-XX-1'] },
        { level: 1, title: '', gist: '', fromRfp: false, principles: [] },
      ],
      notes: ['', '확인'],
    }
    const draft = cleanOutlineDraft(raw, known, false)
    expect(draft.rows.map((r) => r.level)).toEqual([1, 2])
    expect(draft.rows[1]?.principles).toEqual(['PRN-TA-0001'])
    expect(draft).toMatchObject({ tocFound: false, notes: ['확인'] })
    expect(draft.rows[0]?.fromRfp).toBe(false)
    expect(cleanOutlineDraft(raw, known, true).rows[0]?.fromRfp).toBe(true)
  })
})
