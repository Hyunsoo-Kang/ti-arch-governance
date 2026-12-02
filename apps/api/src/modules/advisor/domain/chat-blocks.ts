/**
 * 흘러나온 답 글 → 블록(data-model `chat@1`, research R2). 인용 토큰 `⟦CODE@vN⟧`·`⟦CODE@vN #n⟧`과 의견 표식 `⟦의견⟧`을 뽑는다.
 * 토큰 형식 검사·판정은 application의 인용 검증기가 한다(여기서는 토큰 안 글을 그대로 넘긴다).
 */

export type ChatBlockKind = 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'

export interface ParsedChatBlock {
  key: string
  kind: ChatBlockKind
  depth: number
  ordered: boolean
  /** 토큰을 뺀 마크다운 인라인 글 */
  text: string
  refs: string[]
  opinion: boolean
}

export const OPINION_TOKEN = '의견'
/** 이 길이 이하의 블록은 사실 주장으로 보지 않는다(맺음말·짧은 연결 문장) */
export const SHORT_BLOCK = 30

const TOKEN = /⟦([^⟦⟧]*)⟧/g
const FENCE = /^\s*```/
const HEADING = /^(#{1,6})\s+(.*)$/
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/

function takeTokens(raw: string): { text: string; refs: string[]; opinion: boolean } {
  const refs: string[] = []
  let opinion = false
  const text = raw.replace(TOKEN, (_, inner: string) => {
    const value = inner.trim()
    if (value === OPINION_TOKEN) opinion = true
    else if (value && !refs.includes(value)) refs.push(value)
    return ''
  })
  return {
    text: text
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([.,!?。:;)])/g, '$1')
      .trim(),
    refs,
    opinion,
  }
}

interface Draft {
  kind: ChatBlockKind
  depth: number
  ordered: boolean
  lines: string[]
}

export function parseChatAnswer(markdown: string): ParsedChatBlock[] {
  const drafts: Draft[] = []
  // 클로저 안에서 좁혀지지 않게 상자에 담는다
  const open: { block: Draft | null; fence: Draft | null } = { block: null, fence: null }
  const close = () => {
    if (open.block) drafts.push(open.block)
    open.block = null
  }
  const start = (block: Draft) => {
    close()
    open.block = block
  }
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    if (open.fence) {
      if (FENCE.test(line)) {
        drafts.push(open.fence)
        open.fence = null
      } else open.fence.lines.push(line)
      continue
    }
    if (FENCE.test(line)) {
      close()
      open.fence = { kind: 'code', depth: 0, ordered: false, lines: [] }
      continue
    }
    if (!line.trim()) {
      close()
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      close()
      drafts.push({
        kind: 'heading',
        depth: heading[1]?.length ?? 1,
        ordered: false,
        lines: [heading[2] ?? ''],
      })
      continue
    }
    const item = LIST_ITEM.exec(line)
    if (item) {
      start({
        kind: 'list_item',
        depth: Math.floor((item[1]?.replace(/\t/g, '  ').length ?? 0) / 2),
        ordered: /\d/.test(item[2] ?? ''),
        lines: [item[3] ?? ''],
      })
      continue
    }
    const quote = QUOTE.exec(line)
    if (quote) {
      if (open.block?.kind !== 'quote') start({ kind: 'quote', depth: 0, ordered: false, lines: [] })
      open.block?.lines.push(quote[1] ?? '')
      continue
    }
    if (open.block && open.block.kind !== 'quote') open.block.lines.push(line.trim())
    else start({ kind: 'paragraph', depth: 0, ordered: false, lines: [line.trim()] })
  }
  close()
  // 닫히지 않은 코드 블록(멈춘 답)도 버리지 않는다
  if (open.fence) drafts.push(open.fence)

  return drafts.map((d, i) => {
    const key = `b${i + 1}`
    if (d.kind === 'code')
      return {
        key,
        kind: d.kind,
        depth: 0,
        ordered: false,
        text: d.lines.join('\n'),
        refs: [],
        opinion: false,
      }
    const { text, refs, opinion } = takeTokens(d.lines.join(d.kind === 'quote' ? '\n' : ' '))
    return { key, kind: d.kind, depth: d.depth, ordered: d.ordered, text, refs, opinion }
  })
}

/** 근거가 필요 없는 블록인지(제목·의견·코드·짧은 글). 그 밖은 확인된 인용이 하나 이상이어야 grounded */
export const groundExempt = (block: Pick<ParsedChatBlock, 'kind' | 'opinion' | 'text'>): boolean =>
  block.kind === 'heading' || block.kind === 'code' || block.opinion || block.text.length <= SHORT_BLOCK

/** 지운 인용 토큰을 원문에서 뺀다(저장 글·이어 묻기 입력용) */
export function stripTokens(markdown: string, keep: (ref: string) => boolean): string {
  return markdown.replace(TOKEN, (whole, inner: string) => {
    const value = inner.trim()
    return value === OPINION_TOKEN || keep(value) ? whole : ''
  })
}
