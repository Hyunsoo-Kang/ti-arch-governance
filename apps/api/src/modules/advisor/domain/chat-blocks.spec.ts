import { describe, expect, it } from 'vitest'
import { groundExempt, parseChatAnswer, stripTokens } from './chat-blocks.js'

describe('답 블록 분할 (data-model chat@1, research R2)', () => {
  it('제목·문단·목록·인용문·코드로 나눈다', () => {
    const blocks = parseChatAnswer(
      [
        '## 결론',
        '',
        '금융 부문 배치 서버는 RHEL을 쓴다 ⟦BSL-TA-0003@v2 #7⟧.',
        '이어지는 줄도 같은 문단이다.',
        '',
        '- 첫째 ⟦ADR-0004@v2⟧',
        '  1. 안쪽 번호 항목',
        '> 인용문 한 줄',
        '> 두 줄',
        '',
        '```',
        '코드 ⟦ADR-0001@v1⟧',
        '```',
      ].join('\n'),
    )
    expect(blocks.map((b) => [b.kind, b.depth, b.ordered])).toEqual([
      ['heading', 2, false],
      ['paragraph', 0, false],
      ['list_item', 0, false],
      ['list_item', 1, true],
      ['quote', 0, false],
      ['code', 0, false],
    ])
    expect(blocks[1]).toMatchObject({
      key: 'b2',
      text: '금융 부문 배치 서버는 RHEL을 쓴다. 이어지는 줄도 같은 문단이다.',
      refs: ['BSL-TA-0003@v2 #7'],
    })
    expect(blocks[4]?.text).toBe('인용문 한 줄\n두 줄')
    // 코드 안의 토큰은 인용이 아니다
    expect(blocks[5]).toMatchObject({ text: '코드 ⟦ADR-0001@v1⟧', refs: [] })
  })

  it('의견 표식과 같은 인용 중복을 정리한다', () => {
    const [block] = parseChatAnswer(
      '더 확인이 필요하면 새 권고를 요청하세요 ⟦의견⟧ ⟦ADR-0004@v2⟧ ⟦ADR-0004@v2⟧',
    )
    expect(block).toMatchObject({ opinion: true, refs: ['ADR-0004@v2'] })
    expect(block?.text).toBe('더 확인이 필요하면 새 권고를 요청하세요')
  })

  it('형식이 틀린 토큰도 그대로 넘긴다(판정은 검증기)', () => {
    const [block] = parseChatAnswer('근거 ⟦아무거나⟧ 문장')
    expect(block?.refs).toEqual(['아무거나'])
  })

  it('닫히지 않은 코드 블록(멈춘 답)도 남긴다', () => {
    expect(parseChatAnswer('```\nconst a = 1').map((b) => b.kind)).toEqual(['code'])
  })

  it('근거가 필요 없는 블록: 제목·의견·코드·30자 이하', () => {
    expect(groundExempt({ kind: 'heading', opinion: false, text: '아주 긴 제목'.repeat(10) })).toBe(true)
    expect(groundExempt({ kind: 'paragraph', opinion: true, text: '가'.repeat(80) })).toBe(true)
    expect(groundExempt({ kind: 'paragraph', opinion: false, text: '가'.repeat(30) })).toBe(true)
    expect(groundExempt({ kind: 'paragraph', opinion: false, text: '가'.repeat(31) })).toBe(false)
  })

  it('지운 인용 토큰만 원문에서 뺀다', () => {
    const kept = stripTokens('A ⟦ADR-0004@v2⟧ B ⟦ADR-9999@v1⟧ ⟦의견⟧', (ref) => ref === 'ADR-0004@v2')
    expect(kept).toBe('A ⟦ADR-0004@v2⟧ B  ⟦의견⟧')
  })
})
