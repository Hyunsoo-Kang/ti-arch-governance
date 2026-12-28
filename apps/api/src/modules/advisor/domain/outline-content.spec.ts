import { outlineLeaves, outlinePageMark, splitOutlinePages } from '@tig/rules'
import { describe, expect, it } from 'vitest'
import { batches, cleanContents, contentBody } from './outline-content.js'

const lines = (n: number) => Array.from({ length: n }, (_, i) => `줄 ${i + 1}`)

describe('제안서 목차 항목별 내용 (072)', () => {
  it('줄이 많은 장표는 고르게 나누고 (1/2)로 센다', () => {
    const pages = splitOutlinePages([
      { topic: '전환', lines: lines(8) },
      { topic: '점검', lines: lines(6) },
    ])
    expect(pages.map((p) => [p.topic, p.lines.length])).toEqual([
      ['전환', 4],
      ['전환', 4],
      ['점검', 6],
    ])
    expect(splitOutlinePages([{ topic: '', lines: [] }])).toHaveLength(1)
    expect([outlinePageMark(0, 1), outlinePageMark(0, 2), outlinePageMark(1, 2)]).toEqual([
      '',
      ' (1/2)',
      ' (2/2)',
    ])
  })

  it('AI 결과는 부탁한 줄만, 글머리표를 떼고 받는다. 내용이 빈 항목은 버린다', () => {
    const out = cleanContents(
      {
        items: [
          { id: 'a', catchphrase: '멈추지 않는 전환', pages: [{ topic: '', lines: ['• 하나', '', '- 둘'] }] },
          { id: 'b', catchphrase: '빈 것', pages: [{ topic: '제목만', lines: [] }] },
          { id: 'x', catchphrase: '모르는 줄', pages: [{ topic: '', lines: ['셋'] }] },
        ],
      },
      new Set(['a', 'b']),
    )
    expect([...out.keys()]).toEqual(['a'])
    expect(out.get('a')?.pages).toEqual([{ topic: '', lines: ['하나', '둘'] }])
  })

  it('사람이 저장하면 나눈 그대로 두고, 내용은 끝 항목에만 쓴다', () => {
    expect(contentBody({ catchphrase: ' 가 ', pages: [{ topic: '', lines: lines(9) }] }).pages).toHaveLength(
      1,
    )
    expect(outlineLeaves([{ level: 1 }, { level: 2 }, { level: 3 }, { level: 2 }, { level: 1 }])).toEqual([
      { level: 3 },
      { level: 2 },
      { level: 1 },
    ])
    expect(batches([1, 2, 3], 2)).toEqual([[1, 2], [3]])
  })
})
