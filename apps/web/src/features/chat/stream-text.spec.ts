import { describe, expect, it } from 'vitest'
import { extractTokens, holdBackPartialToken, splitBlocks, streamWords, stripTokens } from './stream-text'

describe('holdBackPartialToken', () => {
  it('조각 경계에서 잘린 토큰은 닫힐 때까지 붙잡아 둔다', () => {
    expect(holdBackPartialToken('기준을 따른다 ⟦ADR-00')).toBe('기준을 따른다 ')
    expect(holdBackPartialToken('기준을 따른다 ⟦ADR-0004@v2 #')).toBe('기준을 따른다 ')
    expect(holdBackPartialToken('기준을 따른다 ⟦ADR-0004@v2 #3⟧')).toBe('기준을 따른다 ⟦ADR-0004@v2 #3⟧')
    expect(holdBackPartialToken('⟦A@v1⟧ 그리고 ⟦B')).toBe('⟦A@v1⟧ 그리고 ')
    expect(holdBackPartialToken('토큰 없음')).toBe('토큰 없음')
  })

  it('조각을 차례로 붙여도 닫히는 순간 전체 토큰이 나타난다', () => {
    const chunks = ['답입니다 ⟦BSL-', 'TA-0003@v2 ', '#7⟧ 끝']
    let acc = ''
    const seen = chunks.map((c) => {
      acc += c
      return holdBackPartialToken(acc)
    })
    expect(seen).toEqual(['답입니다 ', '답입니다 ', '답입니다 ⟦BSL-TA-0003@v2 #7⟧ 끝'])
  })
})

describe('splitBlocks', () => {
  it('빈 줄로 나누고 완료 전에는 마지막 블록을 열어 둔다', () => {
    expect(splitBlocks('첫 문단\n\n둘째 문단 쓰는 중', false)).toEqual({
      closed: ['첫 문단'],
      open: '둘째 문단 쓰는 중',
    })
    expect(splitBlocks('첫 문단\n\n둘째 문단', true)).toEqual({
      closed: ['첫 문단', '둘째 문단'],
      open: null,
    })
  })

  it('끝에 빈 줄이 오면 마지막 블록도 닫힌다', () => {
    expect(splitBlocks('첫 문단\n\n', false)).toEqual({ closed: ['첫 문단'], open: null })
    expect(splitBlocks('', false)).toEqual({ closed: [], open: null })
  })

  it('코드 울타리는 닫힐 때까지 한 블록이다', () => {
    const open = '설명\n\n```ts\nconst a = 1\n\nconst b = 2\n'
    expect(splitBlocks(open, false)).toEqual({
      closed: ['설명'],
      open: '```ts\nconst a = 1\n\nconst b = 2\n',
    })
    const closed = `${open}\`\`\`\n\n다음`
    expect(splitBlocks(closed, false)).toEqual({
      closed: ['설명', '```ts\nconst a = 1\n\nconst b = 2\n```'],
      open: '다음',
    })
  })
})

describe('extractTokens', () => {
  it('항목 인용을 뽑고 남은 글의 공백을 정리한다', () => {
    const r = extractTokens(
      'PostgreSQL을 쓴다 ⟦BSL-TA-0003@v2 #7⟧. 예외는 ⟦ADR-0004@v2 C-3⟧ ⟦PRN-0001@v1 F-2⟧ 참고 ⟦X@v1 K-1⟧ ⟦Y@v3 B-4⟧',
    )
    expect(r.refs).toEqual([
      'BSL-TA-0003@v2 #7',
      'ADR-0004@v2 C-3',
      'PRN-0001@v1 F-2',
      'X@v1 K-1',
      'Y@v3 B-4',
    ])
    expect(r.text).toBe('PostgreSQL을 쓴다. 예외는 참고')
    expect(r.opinion).toBe(false)
  })

  it('버전만 있는 인용과 의견 표시를 구분한다', () => {
    const r = extractTokens('더 물어보셔도 됩니다 ⟦의견⟧ ⟦ADR-0004@v2⟧ ⟦ADR-0004@v2⟧')
    expect(r).toEqual({ text: '더 물어보셔도 됩니다', refs: ['ADR-0004@v2'], opinion: true })
  })

  it('목록 들여쓰기는 건드리지 않는다', () => {
    expect(extractTokens('- 하나 ⟦A@v1⟧\n  - 둘').text).toBe('- 하나\n  - 둘')
  })
})

describe('stripTokens', () => {
  it('낭독용 평문은 토큰과 잘린 토큰을 모두 뺀다', () => {
    expect(stripTokens('가 ⟦A@v1 #1⟧\n\n나 ⟦의견⟧\n\n다 ⟦B')).toBe('가\n\n나\n\n다')
  })
})

describe('streamWords: 한 단어씩 드러내기', () => {
  it('줄 종류와 단어·칩을 나누고, 자라는 마지막 단어는 완성 수에서 뺀다', () => {
    const { lines, complete } = streamWords(
      '## 결론\n- **RHEL**을 쓴다 ⟦BSL-TA-0003@v2 #7⟧\n맺음 ⟦의견⟧\n다음 단',
      false,
    )
    expect(lines.map((l) => [l.kind, l.marker])).toEqual([
      ['heading', null],
      ['list_item', '•'],
      ['paragraph', null],
      ['paragraph', null],
    ])
    expect(lines[1]?.words.map((w) => [w.text, w.kind])).toEqual([
      ['RHEL을', 'word'],
      ['쓴다', 'word'],
      ['BSL-TA-0003@v2 #7', 'ref'],
    ])
    expect(lines[2]?.words.at(-1)).toMatchObject({ kind: 'opinion' })
    const total = lines.flatMap((l) => l.words).length
    expect(complete).toBe(total - 1)
    expect(streamWords('다음 단', true).complete).toBe(2)
  })

  it('닫히지 않은 토큰은 숨기고, 번호 목록 표시를 남긴다', () => {
    const { lines } = streamWords('1. 첫째 ⟦ADR-00', false)
    expect(lines[0]).toMatchObject({ kind: 'list_item', marker: '1.' })
    expect(lines[0]?.words.map((w) => w.text)).toEqual(['첫째'])
  })
})
