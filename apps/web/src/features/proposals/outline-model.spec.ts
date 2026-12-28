import { outlineNumbers } from '@tig/rules'
import { describe, expect, it } from 'vitest'
import {
  canIndent,
  canMove,
  contentText,
  emptyLeaves,
  isLong,
  joinPage,
  slidesOf,
  splitPage,
  insertAfter,
  moveRow,
  newRow,
  type OutlineRow,
  outlineText,
  removeRow,
  renameRow,
  shiftRow,
  togglePrinciple,
  unplaced,
} from './outline-model'

const row = (title: string, level: number, principles: string[] = []): OutlineRow => ({
  ...newRow(level, title),
  principles,
})
// A > (a1 > x), a2 / B
const tree = () => [row('A', 1), row('a1', 2), row('x', 3), row('a2', 2), row('B', 1)]
const shape = (rows: OutlineRow[]) => rows.map((r) => `${r.level}${r.title}`)

describe('제안서 목차 편집 (072)', () => {
  it('옮기기: 아래 줄까지 함께, 같은 부모 안에서만', () => {
    expect(shape(moveRow(tree(), 1, 1))).toEqual(['1A', '2a2', '2a1', '3x', '1B'])
    expect(shape(moveRow(tree(), 4, -1))).toEqual(['1B', '1A', '2a1', '3x', '2a2'])
    expect(canMove(tree(), 2, 1)).toBe(false)
    expect(canMove(tree(), 1, -1)).toBe(false)
    expect(canMove(tree(), 3, 1)).toBe(false)
  })

  it('단계: 아래 줄도 같이 움직이고 세 단계를 넘지 않는다', () => {
    expect(canIndent(tree(), 0)).toBe(false)
    expect(canIndent(tree(), 1)).toBe(false)
    expect(shape(shiftRow(tree(), 3, 1))).toEqual(['1A', '2a1', '3x', '3a2', '1B'])
    expect(shape(shiftRow(tree(), 1, -1))).toEqual(['1A', '1a1', '2x', '2a2', '1B'])
    const deep = [row('A', 1), row('b', 2), row('c', 2), row('d', 3)]
    expect(canIndent(deep, 2)).toBe(false)
  })

  it('넣기·지우기는 묶음 단위', () => {
    expect(shape(insertAfter(tree(), 1, row('새', 2)))).toEqual(['1A', '2a1', '3x', '2새', '2a2', '1B'])
    expect(shape(insertAfter([], -1, row('새', 1)))).toEqual(['1새'])
    expect(shape(removeRow(tree(), 0))).toEqual(['1B'])
  })

  it('RFP 목차 제목을 바꾸면 RFP 표시가 풀린다', () => {
    const rfp = { ...row('개요', 1), fromRfp: true }
    expect(renameRow(rfp, '개요').fromRfp).toBe(true)
    expect(renameRow(rfp, '개요와 범위').fromRfp).toBe(false)
  })

  it('원칙 배치와 누락, 복사할 글', () => {
    const p = (code: string) => ({
      code,
      name: code,
      requirementId: null,
      area: 'TA' as const,
      status: 'draft' as const,
    })
    const one = togglePrinciple(row('A', 1), 'PRN-TA-0001')
    expect(unplaced([one], [p('PRN-TA-0001'), p('PRN-TA-0002')]).map((x) => x.code)).toEqual(['PRN-TA-0002'])
    expect(togglePrinciple(one, 'PRN-TA-0001').principles).toEqual([])
    expect(outlineText(tree())).toBe('1 A\n  1.1 a1\n    1.1.1 x\n  1.2 a2\n2 B')
    expect(outlineNumbers(tree())).toHaveLength(5)
  })

  it('장표: 나누기·합치기, 넘치면 (1/2)·(2/2)로 복사한다', () => {
    const page = (n: number) => ({ topic: '전환', lines: Array.from({ length: n }, (_, i) => `줄 ${i + 1}`) })
    expect(isLong(page(6))).toBe(false)
    expect(splitPage([page(8)], 0).map((p) => p.lines.length)).toEqual([4, 4])
    expect(splitPage([page(3)], 0).map((p) => p.lines.length)).toEqual([2, 1])
    const one = [page(1)]
    expect(splitPage(one, 0)).toBe(one)
    expect(joinPage([page(2), page(3)], 1)).toEqual([
      { topic: '전환', lines: ['줄 1', '줄 2', '줄 1', '줄 2', '줄 3'] },
    ])
    const rows = [
      { ...row('A', 1), id: 'a' },
      { ...row('B', 1), id: 'b' },
    ]
    const content = {
      rowId: 'a',
      etag: '"1"',
      status: 'ready' as const,
      catchphrase: '멈추지 않는 전환',
      pages: [page(1), page(1)],
      canUndo: false,
    }
    const contents = new Map([['a', content]])
    expect(contentText(rows, contents)).toBe(
      '1 A (1/2)\n“멈추지 않는 전환”\n[전환]\n- 줄 1\n\n1 A (2/2)\n“멈추지 않는 전환”\n[전환]\n- 줄 1\n\n2 B',
    )
    expect(slidesOf(rows, contents).map((x) => [x.chapter, x.title, x.first])).toEqual([
      ['1 A', 'A (1/2)', true],
      ['1 A', 'A (2/2)', false],
    ])
    expect(emptyLeaves(rows, contents).map((r) => r.id)).toEqual(['b'])
  })
})
