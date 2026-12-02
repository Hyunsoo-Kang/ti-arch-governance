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
