// 흐르는 답 글을 블록·토큰으로 나누는 순수 함수(R2 인용 토큰 ⟦CODE@vN #n⟧, ⟦의견⟧).

export const TOKEN_RE = /⟦([^⟦⟧]*)⟧/g
export const OPINION = '의견'
const FENCE_RE = /^\s*(```|~~~)/

/** 아직 닫히지 않은 끝의 `⟦…`를 떼어 낸다 — 조각 경계에서 토큰이 날것으로 보이지 않게. */
export function holdBackPartialToken(text: string): string {
  const open = text.lastIndexOf('⟦')
  if (open === -1) return text
  return text.indexOf('⟧', open) === -1 ? text.slice(0, open) : text
}

export interface BlockSplit {
  closed: string[]
  open: string | null
}

/**
 * 빈 줄로 블록을 나눈다. 코드 울타리 안의 빈 줄은 블록을 끊지 않는다. 완료 전에는 마지막 블록을 열린 블록으로 둔다.
 * 열린 블록은 언제나 text의 꼬리와 글자 그대로 같다 — 화면이 글자 위치로 새 단어를 가려내는 데 기댄다.
 */
export function splitBlocks(text: string, done: boolean): BlockSplit {
  const blocks: string[] = []
  let current: string[] = []
  let inFence = false
  const flush = () => {
    if (current.length > 0) blocks.push(current.join('\n'))
    current = []
  }
  for (const line of text.split('\n')) {
    if (FENCE_RE.test(line)) inFence = !inFence
    if (!inFence && line.trim() === '') {
      flush()
      continue
    }
    current.push(line)
  }
  // 끝에 빈 줄이 와서 이미 비워졌다면 마지막 블록은 닫힌 것이다(울타리 안이면 아직 열림).
  const trailingBreak = current.length === 0
  flush()
  if (done || (trailingBreak && !inFence)) return { closed: blocks, open: null }
  const open = blocks.pop() ?? null
  return { closed: blocks, open }
}

export interface ExtractedTokens {
  text: string
  refs: string[]
  opinion: boolean
}

/** 블록에서 토큰을 빼고 인용·의견 표시를 따로 돌려준다. */
export function extractTokens(block: string): ExtractedTokens {
  const refs: string[] = []
  let opinion = false
  const stripped = block.replace(TOKEN_RE, (_m, inner: string) => {
    const ref = inner.trim().replace(/\s+/g, ' ')
    if (ref === OPINION) opinion = true
    else if (ref && !refs.includes(ref)) refs.push(ref)
    return ''
  })
  const text = stripped
    .split('\n')
    // 줄 앞 들여쓰기(목록·코드)는 두고, 토큰이 빠진 자리의 겹친 공백만 줄인다.
    .map((line) =>
      line
        .replace(/(\S)[ \t]{2,}/g, '$1 ')
        .replace(/[ \t]+([.,;:!?)\]])/g, '$1')
        .replace(/[ \t]+$/, ''),
    )
    .join('\n')
    .trim()
  return { text, refs, opinion }
}

/** 화면 낭독기용 평문 — 토큰을 모두 뺀다. */
export function stripTokens(text: string): string {
  return splitBlocks(holdBackPartialToken(text), true)
    .closed.map((b) => extractTokens(b).text)
    .filter(Boolean)
    .join('\n\n')
}

export interface StreamWord {
  /** 전체 순서(드러낼 차례) */
  i: number
  text: string
  /** 인용 토큰은 칩, 의견 표식은 꼬리표로 그린다 */
  kind: 'word' | 'ref' | 'opinion'
}

export interface StreamLine {
  key: string
  kind: 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'
  depth: number
  marker: string | null
  words: StreamWord[]
}

const LIST_ITEM_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const HEADING_RE = /^#{1,6}\s+(.*)$/
const QUOTE_RE = /^\s*>\s?(.*)$/
/** 흐르는 중에는 인라인 마크다운 기호를 빼고 글만 보인다(끝나면 검증된 답이 마크다운으로 그린다) */
const INLINE_MARKS_RE = /\*\*|__|`/g

/**
 * 흐르는 글 → 줄·단어(designbookmark "Streaming reply"처럼 한 단어씩 드러내기 위함).
 * `complete`는 뒤에 공백이 와서 더 길어지지 않을 단어 수다. 끝나면 모두 완성.
 */
export function streamWords(raw: string, done: boolean): { lines: StreamLine[]; complete: number } {
  const text = done ? raw : holdBackPartialToken(raw)
  const lines: StreamLine[] = []
  let i = 0
  let fence = false
  for (const [n, line] of text.split('\n').entries()) {
    if (FENCE_RE.test(line)) {
      fence = !fence
      continue
    }
    if (!line.trim()) continue
    let kind: StreamLine['kind'] = fence ? 'code' : 'paragraph'
    let depth = 0
    let marker: string | null = null
    let body = line
    const heading = fence ? null : HEADING_RE.exec(line)
    const item = fence ? null : LIST_ITEM_RE.exec(line)
    const quote = fence ? null : QUOTE_RE.exec(line)
    if (heading) {
      kind = 'heading'
      body = heading[1] ?? ''
    } else if (item) {
      kind = 'list_item'
      depth = Math.floor((item[1]?.length ?? 0) / 2)
      marker = /\d/.test(item[2] ?? '') ? (item[2] ?? null) : '•'
      body = item[3] ?? ''
    } else if (quote) {
      kind = 'quote'
      body = quote[1] ?? ''
    }
    const words: StreamWord[] = []
    // 토큰은 한 덩어리, 나머지는 공백으로 나눈다
    for (const part of body.split(/(⟦[^⟦⟧]*⟧)/)) {
      const token = /^⟦([^⟦⟧]*)⟧$/.exec(part)
      if (token) {
        const ref = (token[1] ?? '').trim().replace(/\s+/g, ' ')
        if (ref) words.push({ i: i++, text: ref, kind: ref === OPINION ? 'opinion' : 'ref' })
        continue
      }
      const plain = kind === 'code' ? part : part.replace(INLINE_MARKS_RE, '')
      for (const w of plain.split(/\s+/).filter(Boolean)) words.push({ i: i++, text: w, kind: 'word' })
    }
    lines.push({ key: `l${n}`, kind, depth, marker, words })
  }
  // 끝이 공백·줄바꿈이 아니면 마지막 단어는 아직 자라는 중이다
  const growing = !done && i > 0 && !/\s$/.test(text) && !/⟧$/.test(text)
  return { lines, complete: growing ? i - 1 : i }
}
